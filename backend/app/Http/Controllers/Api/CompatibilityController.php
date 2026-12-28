<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PrinterCategoryPartCompatibility;
use App\Models\PrinterModelPartCompatibility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompatibilityController extends Controller
{
    /**
     * Category level compatibility list.
     */
    public function categoryIndex(Request $request): JsonResponse
    {
        $query = PrinterCategoryPartCompatibility::with(['category', 'part.category'])->orderBy('printer_category_id');

        if ($request->filled('printer_category_id')) {
            $query->where('printer_category_id', $request->printer_category_id);
        }

        if ($request->filled('part_id')) {
            $query->where('part_id', $request->part_id);
        }

        return response()->json($query->get());
    }

    public function storeCategory(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'printer_category_id' => 'required|exists:printer_categories,id',
            'part_id' => 'required|exists:parts,id',
            'notes' => 'nullable|string',
        ]);

        $record = PrinterCategoryPartCompatibility::updateOrCreate(
            ['printer_category_id' => $data['printer_category_id'], 'part_id' => $data['part_id']],
            ['notes' => $data['notes'] ?? null]
        );

        AuditLog::record('set_category_part_compatibility', 'PrinterCategoryPartCompatibility', $record->id, null, $record->toArray());

        return response()->json($record->load(['category', 'part']), 201);
    }

    public function destroyCategory(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $record = PrinterCategoryPartCompatibility::findOrFail($id);
        $old = $record->toArray();
        $record->delete();
        AuditLog::record('remove_category_part_compatibility', 'PrinterCategoryPartCompatibility', $id, $old, null);

        return response()->json(['message' => 'Category compatibility removed successfully']);
    }

    /**
     * Model level compatibility list.
     */
    public function modelIndex(Request $request): JsonResponse
    {
        $query = PrinterModelPartCompatibility::with(['model.category', 'part.category'])->orderBy('printer_model_id');

        if ($request->filled('printer_model_id')) {
            $query->where('printer_model_id', $request->printer_model_id);
        }

        if ($request->filled('part_id')) {
            $query->where('part_id', $request->part_id);
        }

        return response()->json($query->get());
    }

    public function storeModel(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'printer_model_id' => 'required|exists:printer_models,id',
            'part_id' => 'required|exists:parts,id',
            'is_allowed' => 'required|boolean',
            'notes' => 'nullable|string',
        ]);

        $record = PrinterModelPartCompatibility::updateOrCreate(
            ['printer_model_id' => $data['printer_model_id'], 'part_id' => $data['part_id']],
            ['is_allowed' => $data['is_allowed'], 'notes' => $data['notes'] ?? null]
        );

        AuditLog::record('set_model_part_compatibility', 'PrinterModelPartCompatibility', $record->id, null, $record->toArray());

        return response()->json($record->load(['model', 'part']), 201);
    }

    public function destroyModel(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->hasPermission('parts.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $record = PrinterModelPartCompatibility::findOrFail($id);
        $old = $record->toArray();
        $record->delete();
        AuditLog::record('remove_model_part_compatibility', 'PrinterModelPartCompatibility', $id, $old, null);

        return response()->json(['message' => 'Model compatibility override removed successfully']);
    }
}
