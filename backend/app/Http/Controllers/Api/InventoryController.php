<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InventoryBalance;
use App\Models\InventoryTransaction;
use App\Models\Part;
use App\Models\StockTransfer;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    protected InventoryService $inventoryService;

    public function __construct(InventoryService $inventoryService)
    {
        $this->inventoryService = $inventoryService;
    }

    /**
     * Get inventory balances breakdown across locations.
     */
    public function index(Request $request): JsonResponse
    {
        $query = InventoryBalance::with(['part.category', 'stockLocation'])->orderBy('stock_location_id');

        if ($request->filled('stock_location_id')) {
            $query->where('stock_location_id', $request->stock_location_id);
        }

        if ($request->filled('part_id')) {
            $query->where('part_id', $request->part_id);
        }

        if ($request->filled('part_category_id')) {
            $query->whereHas('part', function ($q) use ($request) {
                $q->where('part_category_id', $request->part_category_id);
            });
        }

        $balances = $query->get()->map(function ($b) {
            $b->available_quantity = max(0, (int)$b->on_hand_quantity - (int)$b->reserved_quantity);
            $b->is_low_stock = $b->available_quantity <= (int)($b->part?->reorder_level ?? 5);
            return $b;
        });

        return response()->json($balances);
    }

    /**
     * List stock transfers.
     */
    public function transfers(Request $request): JsonResponse
    {
        $query = StockTransfer::with(['fromLocation', 'toLocation', 'part.category', 'transferredByUser'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->paginate(25));
    }

    /**
     * Execute a stock transfer.
     */
    public function createTransfer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_location_id' => 'required|exists:stock_locations,id',
            'to_location_id' => 'required|exists:stock_locations,id',
            'part_id' => 'required|exists:parts,id',
            'quantity' => 'required|integer|min:1',
            'notes' => 'nullable|string',
        ]);

        $transfer = $this->inventoryService->transferStock(
            (int)$data['from_location_id'],
            (int)$data['to_location_id'],
            (int)$data['part_id'],
            (int)$data['quantity'],
            $request->user(),
            $data['notes'] ?? null
        );

        return response()->json($transfer->load(['fromLocation', 'toLocation', 'part']), 201);
    }

    /**
     * Execute a batch stock transfer (e.g. issuing 5-6 parts to technician trunk or returning them).
     */
    public function batchTransfer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_location_id' => 'required|exists:stock_locations,id',
            'to_location_id' => 'required|exists:stock_locations,id',
            'items' => 'required|array|min:1',
            'items.*.part_id' => 'required|exists:parts,id',
            'items.*.quantity' => 'required|integer|min:1',
            'notes' => 'nullable|string',
        ]);

        $results = DB::transaction(function () use ($data, $request) {
            $created = [];
            foreach ($data['items'] as $item) {
                $created[] = $this->inventoryService->transferStock(
                    (int)$data['from_location_id'],
                    (int)$data['to_location_id'],
                    (int)$item['part_id'],
                    (int)$item['quantity'],
                    $request->user(),
                    $data['notes'] ?? null
                );
            }
            return $created;
        });

        return response()->json([
            'message' => 'Batch stock transfer completed successfully',
            'transfers' => $results
        ], 201);
    }

    /**
     * Perform inventory adjustment / stock-in / restock / damage write-off.
     */
    public function adjustStock(Request $request): JsonResponse
    {
        $data = $request->validate([
            'stock_location_id' => 'required|exists:stock_locations,id',
            'part_id' => 'required|exists:parts,id',
            'new_on_hand' => 'required|integer|min:0',
            'reason' => 'required|in:purchase_in,stock_return,damaged_waste,adjustment',
            'notes' => 'nullable|string',
        ]);

        $balance = $this->inventoryService->adjustStock(
            (int)$data['stock_location_id'],
            (int)$data['part_id'],
            (int)$data['new_on_hand'],
            $data['reason'],
            $request->user(),
            $data['notes'] ?? null
        );

        return response()->json($balance->load(['part', 'stockLocation']));
    }

    /**
     * List permanent inventory audit transactions.
     */
    public function transactions(Request $request): JsonResponse
    {
        $query = InventoryTransaction::with(['stockLocation', 'part.category', 'user'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('transaction_type')) {
            $query->where('transaction_type', $request->transaction_type);
        }

        if ($request->filled('stock_location_id')) {
            $query->where('stock_location_id', $request->stock_location_id);
        }

        if ($request->filled('part_id')) {
            $query->where('part_id', $request->part_id);
        }

        return response()->json($query->paginate(30));
    }

    /**
     * Low stock alerts across all inventory.
     */
    public function lowStock(): JsonResponse
    {
        $parts = Part::with(['category', 'balances.stockLocation'])
            ->where('status', 'active')
            ->get()
            ->map(function ($part) {
                $onHand = (int)$part->balances->sum('on_hand_quantity');
                $reserved = (int)$part->balances->sum('reserved_quantity');
                $avail = max(0, $onHand - $reserved);
                $part->total_on_hand = $onHand;
                $part->total_reserved = $reserved;
                $part->total_available = $avail;
                return $part;
            })
            ->filter(fn($p) => $p->total_available <= (int)$p->reorder_level)
            ->values();

        return response()->json($parts);
    }
}
