<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Part;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Part::with(['category', 'balances.stockLocation'])->orderBy('part_name');

        if ($request->filled('part_category_id')) {
            $query->where('part_category_id', $request->part_category_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('part_name', $like, "%{$s}%")
                  ->orWhere('part_code', $like, "%{$s}%")
                  ->orWhere('brand', $like, "%{$s}%");
            });
        }

        $parts = $query->get()->map(function ($part) {
            $onHand = (int)$part->balances->sum('on_hand_quantity');
            $reserved = (int)$part->balances->sum('reserved_quantity');
            $part->total_on_hand = $onHand;
            $part->total_reserved = $reserved;
            $part->total_available = max(0, $onHand - $reserved);
            $part->is_low_stock = $part->total_available <= (int)$part->reorder_level;
            return $part;
        });

        if ($request->filled('low_stock_only') && filter_var($request->low_stock_only, FILTER_VALIDATE_BOOLEAN)) {
            $parts = $parts->filter(fn($p) => $p->is_low_stock)->values();
        }

        return response()->json($parts);
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'part_name' => 'required|string|max:255',
            'part_code' => 'required|string|max:50|unique:parts,part_code',
            'part_category_id' => 'required|exists:part_categories,id',
            'unit_of_measurement' => 'required|string|max:50',
            'brand' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'reorder_level' => 'required|integer|min:0',
            'status' => 'required|in:active,inactive',
        ]);

        $part = Part::create($data);
        AuditLog::record('create_part', 'Part', $part->id, null, $part->toArray());

        return response()->json($part->load('category'), 201);
    }

    public function show(Part $part): JsonResponse
    {
        $part->load([
            'category',
            'balances.stockLocation',
            'compatibleCategories',
            'modelCompatibilities.model',
            'transactions.stockLocation',
            'transactions.user'
        ]);

        $onHand = (int)$part->balances->sum('on_hand_quantity');
        $reserved = (int)$part->balances->sum('reserved_quantity');
        $part->total_on_hand = $onHand;
        $part->total_reserved = $reserved;
        $part->total_available = max(0, $onHand - $reserved);
        $part->is_low_stock = $part->total_available <= (int)$part->reorder_level;

        return response()->json($part);
    }

    public function update(Request $request, Part $part): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'part_name' => 'sometimes|required|string|max:255',
            'part_code' => "sometimes|required|string|max:50|unique:parts,part_code,{$part->id}",
            'part_category_id' => 'sometimes|required|exists:part_categories,id',
            'unit_of_measurement' => 'sometimes|required|string|max:50',
            'brand' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'reorder_level' => 'sometimes|required|integer|min:0',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $part->toArray();
        $part->update($data);
        AuditLog::record('update_part', 'Part', $part->id, $old, $part->toArray());

        return response()->json($part->load('category'));
    }

    public function destroy(Request $request, Part $part): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasBalancesOrTrans = $part->balances()->where('on_hand_quantity', '>', 0)->exists() || $part->transactions()->exists();

        if ($hasBalancesOrTrans && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Cannot delete part with active inventory or transaction history. Pass force=true to delete.',
                'has_relations' => true,
            ], 422);
        }

        $old = $part->toArray();
        $part->delete();
        AuditLog::record('delete_part', 'Part', $part->id, $old, null);

        return response()->json(['message' => 'Part deleted successfully']);
    }
}
