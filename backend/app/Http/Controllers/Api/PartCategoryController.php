<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PartCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartCategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = PartCategory::withCount('parts')->orderBy('name');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:part_categories,code',
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
        ]);

        $category = PartCategory::create($data);
        AuditLog::record('create_part_category', 'PartCategory', $category->id, null, $category->toArray());

        return response()->json($category, 201);
    }

    public function show(PartCategory $partCategory): JsonResponse
    {
        return response()->json($partCategory->load('parts'));
    }

    public function update(Request $request, PartCategory $partCategory): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => "sometimes|required|string|max:50|unique:part_categories,code,{$partCategory->id}",
            'description' => 'nullable|string',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $partCategory->toArray();
        $partCategory->update($data);
        AuditLog::record('update_part_category', 'PartCategory', $partCategory->id, $old, $partCategory->toArray());

        return response()->json($partCategory);
    }

    public function destroy(Request $request, PartCategory $partCategory): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($partCategory->parts()->exists()) {
            return response()->json([
                'message' => 'Cannot delete part category that contains spare parts. Deactivate it instead.',
            ], 422);
        }

        $old = $partCategory->toArray();
        $partCategory->delete();
        AuditLog::record('delete_part_category', 'PartCategory', $partCategory->id, $old, null);

        return response()->json(['message' => 'Part category deleted successfully']);
    }
}
