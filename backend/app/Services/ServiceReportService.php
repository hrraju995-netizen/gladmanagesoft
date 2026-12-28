<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Company;
use App\Models\Employee;
use App\Models\Location;
use App\Models\Part;
use App\Models\Printer;
use App\Models\ServiceReport;
use App\Models\ServiceReportPart;
use App\Models\ServiceReportPrinter;
use App\Models\ServiceReportWorkItem;
use App\Models\SystemSetting;
use App\Models\User;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ServiceReportService
{
    protected CompatibilityService $compatibilityService;
    protected InventoryService $inventoryService;

    public function __construct(CompatibilityService $compatibilityService, InventoryService $inventoryService)
    {
        $this->compatibilityService = $compatibilityService;
        $this->inventoryService = $inventoryService;
    }

    /**
     * Generate a collision-safe unique report number (SR-YYYYMM-NNNNN).
     */
    protected function generateReportNumber(): string
    {
        $prefix = 'SR-' . date('Ym') . '-';
        $latest = ServiceReport::where('report_number', 'like', $prefix . '%')
            ->orderBy('report_number', 'desc')
            ->lockForUpdate()
            ->first();

        $nextNum = 1;
        if ($latest) {
            $suffix = substr($latest->report_number, strlen($prefix));
            if (is_numeric($suffix)) {
                $nextNum = (int)$suffix + 1;
            }
        }

        $candidate = $prefix . str_pad((string)$nextNum, 5, '0', STR_PAD_LEFT);
        while (ServiceReport::where('report_number', $candidate)->exists()) {
            $nextNum++;
            $candidate = $prefix . str_pad((string)$nextNum, 5, '0', STR_PAD_LEFT);
        }

        return $candidate;
    }

    /**
     * Validate and attach printer entries, work items, and parts to a report.
     */
    protected function syncReportPrinters(ServiceReport $report, Company $company, Location $location, array $printersData, bool $saveAsDraft): void
    {
        $requireNote = SystemSetting::get('require_service_history_note', true);
        $allowSerialOverride = SystemSetting::get('allow_manual_serial_override', true);

        foreach ($printersData as $pData) {
            $printer = Printer::with('model')->findOrFail($pData['printer_id']);

            if ((int)$printer->company_id !== (int)$company->id || (int)$printer->location_id !== (int)$location->id) {
                throw ValidationException::withMessages([
                    'printers' => ["Printer '{$printer->name}' does not belong to the selected company and location."],
                ]);
            }

            if (!$saveAsDraft && $requireNote && empty(trim($pData['service_history_note'] ?? ''))) {
                throw ValidationException::withMessages([
                    'service_history_note' => ["A printer-specific service history note is required for {$printer->name}."],
                ]);
            }

            $reportPrinter = ServiceReportPrinter::create([
                'service_report_id' => $report->id,
                'printer_id' => $printer->id,
                'serial_number_override' => $allowSerialOverride ? ($pData['serial_number_override'] ?? null) : null,
                'hostname_override' => $allowSerialOverride ? ($pData['hostname_override'] ?? null) : null,
                'problem_complaint' => $pData['problem_complaint'] ?? null,
                'work_performed_details' => $pData['work_performed_details'] ?? null,
                'findings_test_results' => $pData['findings_test_results'] ?? null,
                'recommendations' => $pData['recommendations'] ?? null,
                'service_history_note' => $pData['service_history_note'] ?? 'Service completed.',
            ]);

            if (!empty($pData['work_catalog_ids']) && is_array($pData['work_catalog_ids'])) {
                foreach (array_unique($pData['work_catalog_ids']) as $wcId) {
                    ServiceReportWorkItem::create([
                        'service_report_printer_id' => $reportPrinter->id,
                        'service_work_catalog_id' => $wcId,
                    ]);
                }
            }

            if (!empty($pData['parts']) && is_array($pData['parts'])) {
                foreach ($pData['parts'] as $partItem) {
                    $partId = (int)$partItem['part_id'];
                    $qty = (int)$partItem['quantity'];
                    $stockLocationId = (int)($partItem['stock_location_id'] ?? 1);

                    if ($qty <= 0) {
                        continue;
                    }

                    $isCompatible = $this->compatibilityService->isPartCompatibleWithModel($partId, $printer->printer_model_id);
                    if (!$isCompatible) {
                        $part = Part::find($partId);
                        $partName = $part ? $part->part_name : "Part #{$partId}";
                        throw ValidationException::withMessages([
                            'parts' => ["Part '{$partName}' is NOT approved/compatible for printer model '{$printer->model->model_name}'."],
                        ]);
                    }

                    ServiceReportPart::create([
                        'service_report_printer_id' => $reportPrinter->id,
                        'part_id' => $partId,
                        'stock_location_id' => $stockLocationId,
                        'quantity' => $qty,
                        'status' => $saveAsDraft ? 'released' : 'reserved',
                    ]);
                }
            }
        }
    }

    /**
     * Create and submit (or save as draft) a multi-printer service report.
     */
    public function submitServiceReport(array $data, User $user): ServiceReport
    {
        if (!$user->canSubmitReports()) {
            throw ValidationException::withMessages([
                'user' => ['You do not have permission to submit service reports.'],
            ]);
        }

        $saveAsDraft = (bool)($data['save_as_draft'] ?? false);

        return DB::transaction(function () use ($data, $user, $saveAsDraft) {
            $company = Company::findOrFail($data['company_id']);
            $location = Location::where('id', $data['location_id'])
                ->where('company_id', $company->id)
                ->firstOrFail();

            $employee = Employee::findOrFail($data['employee_id']);
            if (!$employee->active_status) {
                throw ValidationException::withMessages([
                    'employee_id' => ['The selected employee is not active.'],
                ]);
            }

            if (empty($data['printers']) || !is_array($data['printers'])) {
                throw ValidationException::withMessages([
                    'printers' => ['At least one printer must be included in the service report.'],
                ]);
            }

            $printerIds = array_column($data['printers'], 'printer_id');
            if (count($printerIds) !== count(array_unique($printerIds))) {
                throw ValidationException::withMessages([
                    'printers' => ['Duplicate printers cannot be added to the same service report.'],
                ]);
            }

            $reportNumber = $this->generateReportNumber();

            $report = ServiceReport::create([
                'report_number' => $reportNumber,
                'company_id' => $company->id,
                'employee_id' => $employee->id,
                'location_id' => $location->id,
                'service_date' => $data['service_date'] ?? date('Y-m-d'),
                'start_time' => $data['start_time'] ?? null,
                'status' => $saveAsDraft ? 'draft' : 'submitted',
                'overall_visit_note' => $data['overall_visit_note'] ?? null,
                'created_by' => $user->id,
                'submitted_at' => $saveAsDraft ? null : now(),
                'submitted_by' => $saveAsDraft ? null : $user->id,
            ]);

            $this->syncReportPrinters($report, $company, $location, $data['printers'], $saveAsDraft);

            if (!$saveAsDraft) {
                $this->inventoryService->reserveReportInventory($report);
            }

            AuditLog::record(
                $saveAsDraft ? 'draft_service_report' : 'submit_service_report',
                'ServiceReport',
                $report->id,
                null,
                [
                    'report_number' => $report->report_number,
                    'status' => $report->status,
                    'printers_count' => count($data['printers']),
                ]
            );

            return $report;
        });
    }

    /**
     * Update a draft or correction_required service report and optionally resubmit.
     */
    public function updateReport(ServiceReport $report, array $data, User $user): ServiceReport
    {
        if (!in_array($report->status, ['draft', 'correction_required'], true)) {
            throw ValidationException::withMessages([
                'status' => ["Only draft or correction-required reports can be edited. Current status: {$report->status}."],
            ]);
        }

        $isOwner = ($report->created_by && (int)$report->created_by === (int)$user->id)
            || ($report->submitted_by && (int)$report->submitted_by === (int)$user->id)
            || ($report->employee && (int)$report->employee->user_id === (int)$user->id);

        if (!$isOwner && !$user->isServiceManager() && !$user->hasPermission('service_reports.create')) {
            throw ValidationException::withMessages([
                'user' => ['You do not have permission to edit this service report.'],
            ]);
        }

        $saveAsDraft = (bool)($data['save_as_draft'] ?? false);

        return DB::transaction(function () use ($report, $data, $user, $saveAsDraft) {
            $company = Company::findOrFail($data['company_id']);
            $location = Location::where('id', $data['location_id'])
                ->where('company_id', $company->id)
                ->firstOrFail();

            $employee = Employee::findOrFail($data['employee_id']);
            if (!$employee->active_status) {
                throw ValidationException::withMessages([
                    'employee_id' => ['The selected employee is not active.'],
                ]);
            }

            if (empty($data['printers']) || !is_array($data['printers'])) {
                throw ValidationException::withMessages([
                    'printers' => ['At least one printer must be included in the service report.'],
                ]);
            }

            $printerIds = array_column($data['printers'], 'printer_id');
            if (count($printerIds) !== count(array_unique($printerIds))) {
                throw ValidationException::withMessages([
                    'printers' => ['Duplicate printers cannot be added to the same service report.'],
                ]);
            }

            $oldStatus = $report->status;

            // Release any existing active reservations before replacing items
            $this->inventoryService->releaseReportReservations($report);

            // Replace printer entries (cascades parts and work items)
            $report->reportPrinters()->delete();

            $report->update([
                'company_id' => $company->id,
                'employee_id' => $employee->id,
                'location_id' => $location->id,
                'service_date' => $data['service_date'] ?? $report->service_date,
                'start_time' => $data['start_time'] ?? $report->start_time,
                'overall_visit_note' => $data['overall_visit_note'] ?? null,
                'status' => $saveAsDraft ? 'draft' : 'submitted',
                'submitted_at' => $saveAsDraft ? $report->submitted_at : now(),
                'submitted_by' => $saveAsDraft ? $report->submitted_by : $user->id,
                'correction_notes' => $saveAsDraft ? $report->correction_notes : null,
            ]);

            $report->unsetRelation('reportPrinters');
            $this->syncReportPrinters($report, $company, $location, $data['printers'], $saveAsDraft);

            if (!$saveAsDraft) {
                $report->unsetRelation('reportPrinters');
                $this->inventoryService->reserveReportInventory($report);
            }

            AuditLog::record(
                $saveAsDraft ? 'update_service_report_draft' : 'resubmit_service_report',
                'ServiceReport',
                $report->id,
                ['status' => $oldStatus],
                [
                    'report_number' => $report->report_number,
                    'status' => $report->status,
                    'printers_count' => count($data['printers']),
                ]
            );

            return $report->fresh([
                'company',
                'location',
                'employee',
                'reportPrinters.printer.model.category',
                'reportPrinters.parts.part',
                'reportPrinters.workItems.workCatalog',
                'attachments',
            ]);
        });
    }

    /**
     * Approve service report and finalize stock.
     */
    public function approveReport(ServiceReport $report, User $approver): ServiceReport
    {
        return DB::transaction(function () use ($report, $approver) {
            $this->inventoryService->finalizeReportApproval($report, $approver);
            return $report->fresh(['reportPrinters.parts', 'reportPrinters.printer', 'company', 'location', 'employee']);
        });
    }

    /**
     * Reject service report and release reservations.
     */
    public function rejectReport(ServiceReport $report, User $rejecter, string $reason): ServiceReport
    {
        return DB::transaction(function () use ($report, $rejecter, $reason) {
            if ($report->status === 'approved') {
                throw new Exception("Approved reports cannot be directly rejected. Reversal transactions must be used.");
            }

            $this->inventoryService->releaseReportReservations($report);

            $report->update([
                'status' => 'rejected',
                'rejected_at' => now(),
                'rejected_by' => $rejecter->id,
                'rejection_reason' => $reason,
            ]);

            AuditLog::record('reject_service_report', 'ServiceReport', $report->id, null, ['reason' => $reason]);

            return $report;
        });
    }

    /**
     * Request correction on a report.
     */
    public function requestCorrection(ServiceReport $report, User $reviewer, string $notes): ServiceReport
    {
        $report->update([
            'status' => 'correction_required',
            'correction_notes' => $notes,
        ]);

        AuditLog::record('request_correction_service_report', 'ServiceReport', $report->id, null, ['notes' => $notes]);

        return $report;
    }
}
