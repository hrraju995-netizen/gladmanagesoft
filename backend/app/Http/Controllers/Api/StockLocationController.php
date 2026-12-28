<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\StockLocation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StockLocationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = StockLocation::with(['employee', 'company'])->withCount('balances')->orderBy('name');

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('inventory.transfer')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:stock_locations,code',
            'type' => 'required|in:central_warehouse,technician_trunk,depot',
            'employee_id' => 'nullable|exists:employees,id',
            'company_id' => 'nullable|exists:companies,id',
            'status' => 'required|in:active,inactive',
        ]);

        $location = StockLocation::create($data);
        AuditLog::record('create_stock_location', 'StockLocation', $location->id, null, $location->toArray());

        return response()->json($location->load(['employee', 'company']), 201);
    }

    public function show(StockLocation $stockLocation): JsonResponse
    {
        $stockLocation->load([
            'employee',
            'company',
            'balances.part.category',
        ]);

        return response()->json($stockLocation);
    }

    public function update(Request $request, StockLocation $stockLocation): JsonResponse
    {
        if (!$request->user()->hasPermission('inventory.transfer')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => "sometimes|required|string|max:50|unique:stock_locations,code,{$stockLocation->id}",
            'type' => 'sometimes|required|in:central_warehouse,technician_trunk,depot',
            'employee_id' => 'nullable|exists:employees,id',
            'company_id' => 'nullable|exists:companies,id',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $stockLocation->toArray();
        $stockLocation->update($data);
        AuditLog::record('update_stock_location', 'StockLocation', $stockLocation->id, $old, $stockLocation->toArray());

        return response()->json($stockLocation->load(['employee', 'company']));
    }

    public function destroy(Request $request, StockLocation $stockLocation): JsonResponse
    {
        if (!$request->user()->hasPermission('inventory.transfer')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($stockLocation->balances()->where('on_hand_quantity', '>', 0)->exists()) {
            return response()->json([
                'message' => 'Cannot delete stock location with non-zero on-hand inventory. Transfer parts first.',
            ], 422);
        }

        $old = $stockLocation->toArray();
        $stockLocation->delete();
        AuditLog::record('delete_stock_location', 'StockLocation', $stockLocation->id, $old, null);

        return response()->json(['message' => 'Stock location deleted successfully']);
    }
}
