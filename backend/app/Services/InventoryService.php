<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\InventoryBalance;
use App\Models\InventoryReservation;
use App\Models\InventoryTransaction;
use App\Models\Part;
use App\Models\Printer;
use App\Models\PrinterServiceHistory;
use App\Models\ServiceReport;
use App\Models\ServiceReportPart;
use App\Models\ServiceReportPrinter;
use App\Models\StockLocation;
use App\Models\StockTransfer;
use App\Models\User;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    /**
     * Reserve inventory for a submitted service report.
     * Validates available stock and places atomic reservations.
     */
    public function reserveReportInventory(ServiceReport $report): void
    {
        // Load report printers and parts
        $report->loadMissing(['reportPrinters.parts.part']);

        foreach ($report->reportPrinters as $reportPrinter) {
            foreach ($reportPrinter->parts as $reportPart) {
                $locationId = $reportPart->stock_location_id;
                $partId = $reportPart->part_id;
                $qty = (int)$reportPart->quantity;

                if ($qty <= 0) {
                    continue;
                }

                // Acquire row-level lock on the inventory balance
                $balance = InventoryBalance::where('stock_location_id', $locationId)
                    ->where('part_id', $partId)
                    ->lockForUpdate()
                    ->first();

                $part = Part::find($partId);
                $location = StockLocation::find($locationId);
                $partLabel = $part ? "{$part->part_name} ({$part->part_code})" : "Part #{$partId}";
                $locationLabel = $location ? $location->name : "Location #{$locationId}";

                if (!$balance) {
                    throw ValidationException::withMessages([
                        'parts' => ["No inventory stock record found for {$partLabel} at {$locationLabel}."],
                    ]);
                }

                $available = (int)$balance->on_hand_quantity - (int)$balance->reserved_quantity;

                if ($available < $qty) {
                    throw ValidationException::withMessages([
                        'parts' => [
                            "Insufficient available stock for {$partLabel} at {$locationLabel}. Available: {$available}, Requested: {$qty}."
                        ],
                    ]);
                }

                // Increment reserved quantity (on-hand remains untouched)
                $balance->reserved_quantity += $qty;
                $balance->save();

                // Create or update active reservation record
                InventoryReservation::create([
                    'service_report_id' => $report->id,
                    'service_report_printer_id' => $reportPrinter->id,
                    'service_report_part_id' => $reportPart->id,
                    'stock_location_id' => $locationId,
                    'part_id' => $partId,
                    'quantity' => $qty,
                    'status' => 'active',
                ]);

                $reportPart->update(['status' => 'reserved']);
            }
        }
    }

    /**
     * Release all reservations for a rejected or cancelled report.
     * Decreases reserved quantity without modifying on-hand stock.
     */
    public function releaseReportReservations(ServiceReport $report): void
    {
        $reservations = InventoryReservation::where('service_report_id', $report->id)
            ->where('status', 'active')
            ->lockForUpdate()
            ->get();

        foreach ($reservations as $res) {
            $balance = InventoryBalance::where('stock_location_id', $res->stock_location_id)
                ->where('part_id', $res->part_id)
                ->lockForUpdate()
                ->first();

            if ($balance) {
                $balance->reserved_quantity = max(0, $balance->reserved_quantity - $res->quantity);
                $balance->save();
            }

            $res->update(['status' => 'released']);
        }

        // Update report parts status
        ServiceReportPart::whereIn('service_report_printer_id', $report->reportPrinters->pluck('id'))
            ->where('status', 'reserved')
            ->update(['status' => 'released']);
    }

    /**
     * Finalize inventory consumption on report approval.
     * Decreases on-hand, releases reservations, creates permanent transaction logs,
     * and generates permanent printer service history records.
     * Includes idempotency protection.
     */
    public function finalizeReportApproval(ServiceReport $report, User $approver): void
    {
        // Check if report is in submitted state before approving
        if ($report->status === 'approved') {
            throw new Exception("Report {$report->report_number} has already been approved.");
        }

        if ($report->status !== 'submitted') {
            throw ValidationException::withMessages([
                'approval' => ["Only submitted reports can be approved. Current status: {$report->status}."],
            ]);
        }

        // Non-self approval check
        if ($report->submitted_by && $report->submitted_by === $approver->id) {
            throw ValidationException::withMessages([
                'approval' => ['A user cannot approve their own service report.'],
            ]);
        }

        if ($report->employee && $report->employee->user_id === $approver->id) {
            throw ValidationException::withMessages([
                'approval' => ['Technicians cannot approve reports for their own service visits.'],
            ]);
        }

        $report->loadMissing(['reportPrinters.parts.part', 'reportPrinters.workItems.workCatalog', 'reportPrinters.printer']);

        $reservations = InventoryReservation::where('service_report_id', $report->id)
            ->where('status', 'active')
            ->lockForUpdate()
            ->get();

        foreach ($reservations as $res) {
            $idempotencyKey = "SR-APP-{$report->id}-RES-{$res->id}-P{$res->part_id}-L{$res->stock_location_id}";

            // Check if transaction already exists for idempotency
            $alreadyProcessed = InventoryTransaction::where('idempotency_key', $idempotencyKey)->exists();
            if ($alreadyProcessed) {
                continue;
            }

            $balance = InventoryBalance::where('stock_location_id', $res->stock_location_id)
                ->where('part_id', $res->part_id)
                ->lockForUpdate()
                ->first();

            if (!$balance) {
                throw new Exception("Inventory balance record missing for part #{$res->part_id} during approval.");
            }

            $onHandBefore = (int)$balance->on_hand_quantity;
            $reservedBefore = (int)$balance->reserved_quantity;

            if ($onHandBefore < $res->quantity) {
                throw new Exception("Insufficient on-hand stock to consume part #{$res->part_id} at location #{$res->stock_location_id}.");
            }

            $onHandAfter = $onHandBefore - $res->quantity;
            $reservedAfter = max(0, $reservedBefore - $res->quantity);

            $balance->on_hand_quantity = $onHandAfter;
            $balance->reserved_quantity = $reservedAfter;
            $balance->save();

            // Permanent audit transaction
            InventoryTransaction::create([
                'transaction_type' => 'service_consumed',
                'stock_location_id' => $res->stock_location_id,
                'part_id' => $res->part_id,
                'quantity' => -$res->quantity,
                'on_hand_before' => $onHandBefore,
                'on_hand_after' => $onHandAfter,
                'reserved_before' => $reservedBefore,
                'reserved_after' => $reservedAfter,
                'reference_type' => 'service_report',
                'reference_id' => $report->id,
                'idempotency_key' => $idempotencyKey,
                'notes' => "Service consumption for Report {$report->report_number}",
                'created_by' => $approver->id,
            ]);

            $res->update(['status' => 'consumed']);

            if ($res->reportPart) {
                $res->reportPart->update(['status' => 'consumed']);
            }
        }

        // Generate permanent service history for each printer in the report
        foreach ($report->reportPrinters as $rp) {
            $partsUsedSummary = $rp->parts->map(function ($partItem) {
                return "{$partItem->part?->part_name} (Qty: {$partItem->quantity})";
            })->filter()->implode(', ');

            $workItemsSummary = $rp->workItems->map(function ($wi) {
                return $wi->workCatalog?->name;
            })->filter()->implode(', ');

            PrinterServiceHistory::create([
                'printer_id' => $rp->printer_id,
                'service_report_id' => $report->id,
                'service_report_printer_id' => $rp->id,
                'service_date' => $report->service_date,
                'employee_id' => $report->employee_id,
                'service_history_note' => $rp->service_history_note,
                'parts_used_summary' => $partsUsedSummary ?: 'None (No parts used)',
                'work_items_summary' => $workItemsSummary ?: 'General maintenance',
            ]);
        }

        // Mark report as approved
        $report->status = 'approved';
        $report->approved_at = now();
        $report->approved_by = $approver->id;
        $report->save();

        AuditLog::record(
            'approve_service_report',
            'ServiceReport',
            $report->id,
            ['status' => 'submitted'],
            ['status' => 'approved', 'approved_by' => $approver->id]
        );
    }

    /**
     * Perform stock transfer between locations.
     */
    public function transferStock(int $fromLocId, int $toLocId, int $partId, int $quantity, User $user, ?string $notes = null): StockTransfer
    {
        if ($fromLocId === $toLocId) {
            throw ValidationException::withMessages(['to_location_id' => ['Source and destination cannot be identical.']]);
        }
        if ($quantity <= 0) {
            throw ValidationException::withMessages(['quantity' => ['Transfer quantity must be greater than zero.']]);
        }

        return DB::transaction(function () use ($fromLocId, $toLocId, $partId, $quantity, $user, $notes) {
            // Lock source balance
            $fromBalance = InventoryBalance::where('stock_location_id', $fromLocId)
                ->where('part_id', $partId)
                ->lockForUpdate()
                ->first();

            if (!$fromBalance) {
                throw ValidationException::withMessages(['part_id' => ['Part not found at source location.']]);
            }

            $available = $fromBalance->on_hand_quantity - $fromBalance->reserved_quantity;
            if ($available < $quantity) {
                throw ValidationException::withMessages([
                    'quantity' => ["Insufficient available stock at source. Available: {$available}, requested: {$quantity}."]
                ]);
            }

            // Lock destination balance or create it
            $toBalance = InventoryBalance::firstOrCreate(
                ['stock_location_id' => $toLocId, 'part_id' => $partId],
                ['on_hand_quantity' => 0, 'reserved_quantity' => 0]
            );
            $toBalance = InventoryBalance::where('id', $toBalance->id)->lockForUpdate()->first();

            // Deduct source
            $fromOnHandBefore = $fromBalance->on_hand_quantity;
            $fromBalance->on_hand_quantity -= $quantity;
            $fromBalance->save();

            // Add destination
            $toOnHandBefore = $toBalance->on_hand_quantity;
            $toBalance->on_hand_quantity += $quantity;
            $toBalance->save();

            $transferNum = 'TRF-' . date('Ymd') . '-' . strtoupper(substr(uniqid(), -5));

            $transfer = StockTransfer::create([
                'transfer_number' => $transferNum,
                'from_location_id' => $fromLocId,
                'to_location_id' => $toLocId,
                'part_id' => $partId,
                'quantity' => $quantity,
                'status' => 'completed',
                'transferred_by' => $user->id,
                'received_by' => $user->id,
                'notes' => $notes,
            ]);

            // Audit transaction logs for both source & destination
            InventoryTransaction::create([
                'transaction_type' => 'stock_transfer',
                'stock_location_id' => $fromLocId,
                'part_id' => $partId,
                'quantity' => -$quantity,
                'on_hand_before' => $fromOnHandBefore,
                'on_hand_after' => $fromBalance->on_hand_quantity,
                'reserved_before' => $fromBalance->reserved_quantity,
                'reserved_after' => $fromBalance->reserved_quantity,
                'reference_type' => 'stock_transfer',
                'reference_id' => $transfer->id,
                'notes' => "Transfer out to location #{$toLocId} ({$transferNum})",
                'created_by' => $user->id,
            ]);

            InventoryTransaction::create([
                'transaction_type' => 'stock_transfer',
                'stock_location_id' => $toLocId,
                'part_id' => $partId,
                'quantity' => $quantity,
                'on_hand_before' => $toOnHandBefore,
                'on_hand_after' => $toBalance->on_hand_quantity,
                'reserved_before' => $toBalance->reserved_quantity,
                'reserved_after' => $toBalance->reserved_quantity,
                'reference_type' => 'stock_transfer',
                'reference_id' => $transfer->id,
                'notes' => "Transfer in from location #{$fromLocId} ({$transferNum})",
                'created_by' => $user->id,
            ]);

            return $transfer;
        });
    }

    /**
     * Manual inventory adjustment (e.g. stock take, damaged waste, purchase restock)
     */
    public function adjustStock(int $locationId, int $partId, int $newOnHand, string $reason, User $user, ?string $notes = null): InventoryBalance
    {
        return DB::transaction(function () use ($locationId, $partId, $newOnHand, $reason, $user, $notes) {
            $balance = InventoryBalance::firstOrCreate(
                ['stock_location_id' => $locationId, 'part_id' => $partId],
                ['on_hand_quantity' => 0, 'reserved_quantity' => 0]
            );
            $balance = InventoryBalance::where('id', $balance->id)->lockForUpdate()->first();

            $onHandBefore = (int)$balance->on_hand_quantity;
            $reservedBefore = (int)$balance->reserved_quantity;
            $diff = $newOnHand - $onHandBefore;

            if ($newOnHand < $reservedBefore) {
                throw ValidationException::withMessages([
                    'new_on_hand' => ["New stock ({$newOnHand}) cannot be less than currently reserved quantity ({$reservedBefore})."]
                ]);
            }

            $balance->on_hand_quantity = $newOnHand;
            $balance->save();

            InventoryTransaction::create([
                'transaction_type' => $reason,
                'stock_location_id' => $locationId,
                'part_id' => $partId,
                'quantity' => $diff,
                'on_hand_before' => $onHandBefore,
                'on_hand_after' => $newOnHand,
                'reserved_before' => $reservedBefore,
                'reserved_after' => $reservedBefore,
                'reference_type' => 'manual_adjustment',
                'notes' => "Manual adjustment: {$reason}. " . ($notes ?? ''),
                'created_by' => $user->id,
            ]);

            return $balance;
        });
    }
}
