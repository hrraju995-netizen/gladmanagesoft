<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PrinterModel;
use App\Services\CompatibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrinterModelController extends Controller
{
    protected CompatibilityService $compatibilityService;

    public function __construct(CompatibilityService $compatibilityService)
    {
        $this->compatibilityService = $compatibilityService;
    }

    public function index(Request $request): JsonResponse
    {
        $query = PrinterModel::with('category')->withCount('printers')->orderBy('brand')->orderBy('model_name');

        if ($request->filled('printer_category_id')) {
            $query->where('printer_category_id', $request->printer_category_id);
        }

        if ($request->filled('brand')) {
            $query->where('brand', $request->brand);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('brand', $like, "%{$s}%")
                  ->orWhere('model_name', $like, "%{$s}%");
            });
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'brand' => 'required|string|max:100',
            'model_name' => 'required|string|max:150',
            'printer_category_id' => 'required|exists:printer_categories,id',
            'specifications' => 'nullable|string',
            'notes' => 'nullable|string',
            'status' => 'required|in:active,inactive',
        ]);

        $exists = PrinterModel::where('brand', $data['brand'])
            ->where('model_name', $data['model_name'])
            ->exists();

        if ($exists) {
            return response()->json(['message' => 'This brand and model already exists.'], 422);
        }

        $model = PrinterModel::create($data);
        AuditLog::record('create_printer_model', 'PrinterModel', $model->id, null, $model->toArray());

        return response()->json($model->load('category'), 201);
    }

    public function show(PrinterModel $printerModel): JsonResponse
    {
        $printerModel->load(['category', 'printers.location', 'modelCompatibilities.part.category']);
        return response()->json($printerModel);
    }

    public function update(Request $request, PrinterModel $printerModel): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'brand' => 'sometimes|required|string|max:100',
            'model_name' => 'sometimes|required|string|max:150',
            'printer_category_id' => 'sometimes|required|exists:printer_categories,id',
            'specifications' => 'nullable|string',
            'notes' => 'nullable|string',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $printerModel->toArray();
        $printerModel->update($data);
        AuditLog::record('update_printer_model', 'PrinterModel', $printerModel->id, $old, $printerModel->toArray());

        return response()->json($printerModel->load('category'));
    }

    public function destroy(Request $request, PrinterModel $printerModel): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasPrinters = $printerModel->printers()->exists();

        if ($hasPrinters && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Cannot delete model with registered printers in service. Pass force=true to delete.',
                'has_relations' => true,
            ], 422);
        }

        $old = $printerModel->toArray();
        $printerModel->delete();
        AuditLog::record('delete_printer_model', 'PrinterModel', $printerModel->id, $old, null);

        return response()->json(['message' => 'Printer model deleted successfully']);
    }

    /**
     * Get compatible parts specifically approved for this printer model.
     */
    public function compatibleParts(Request $request, PrinterModel $printerModel): JsonResponse
    {
        $partCategoryId = $request->filled('part_category_id') ? (int)$request->part_category_id : null;
        $stockLocationId = $request->filled('stock_location_id') ? (int)$request->stock_location_id : null;

        $parts = $this->compatibilityService->getCompatiblePartsForModel($printerModel->id, $partCategoryId, $stockLocationId);
        return response()->json($parts);
    }
}
