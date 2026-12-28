<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PrinterCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrinterCategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = PrinterCategory::withCount('models')->orderBy('name');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:printer_categories,code',
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
        ]);

        $category = PrinterCategory::create($data);
        AuditLog::record('create_printer_category', 'PrinterCategory', $category->id, null, $category->toArray());

        return response()->json($category, 201);
    }

    public function show(PrinterCategory $printerCategory): JsonResponse
    {
        $printerCategory->load(['models.printers', 'compatibleParts.category']);
        return response()->json($printerCategory);
    }

    public function update(Request $request, PrinterCategory $printerCategory): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => "sometimes|required|string|max:50|unique:printer_categories,code,{$printerCategory->id}",
            'description' => 'nullable|string',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $printerCategory->toArray();
        $printerCategory->update($data);
        AuditLog::record('update_printer_category', 'PrinterCategory', $printerCategory->id, $old, $printerCategory->toArray());

        return response()->json($printerCategory);
    }

    public function destroy(Request $request, PrinterCategory $printerCategory): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($printerCategory->models()->exists()) {
            return response()->json([
                'message' => 'Cannot delete printer category with registered printer models. Deactivate it instead.',
            ], 422);
        }

        $old = $printerCategory->toArray();
        $printerCategory->delete();
        AuditLog::record('delete_printer_category', 'PrinterCategory', $printerCategory->id, $old, null);

        return response()->json(['message' => 'Printer category deleted successfully']);
    }
}
