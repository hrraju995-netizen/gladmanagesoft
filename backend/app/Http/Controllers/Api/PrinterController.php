<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Printer;
use App\Services\CompatibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PrinterController extends Controller
{
    protected CompatibilityService $compatibilityService;

    public function __construct(CompatibilityService $compatibilityService)
    {
        $this->compatibilityService = $compatibilityService;
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Printer::with(['company', 'location', 'model.category'])->orderBy('name');

        // Multi-tenant isolation for viewer
        if ($user && $user->role?->name === 'viewer' && $user->company_id) {
            $query->where('company_id', $user->company_id);
        }

        if ($request->filled('company_id')) {
            $query->where('company_id', $request->company_id);
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->location_id);
        }

        if ($request->filled('printer_model_id')) {
            $query->where('printer_model_id', $request->printer_model_id);
        }

        if ($request->filled('printer_category_id')) {
            $query->whereHas('model', function ($q) use ($request) {
                $q->where('printer_category_id', $request->printer_category_id);
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        // Search by printer name, serial number, hostname, IP address, or asset ID
        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('name', $like, "%{$s}%")
                  ->orWhere('serial_number', $like, "%{$s}%")
                  ->orWhere('hostname', $like, "%{$s}%")
                  ->orWhere('ip_address', $like, "%{$s}%")
                  ->orWhere('asset_id', $like, "%{$s}%");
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
            'name' => 'required|string|max:255',
            'company_id' => 'required|exists:companies,id',
            'location_id' => 'required|exists:locations,id',
            'printer_model_id' => 'required|exists:printer_models,id',
            'serial_number' => 'required|string|max:100|unique:printers,serial_number',
            'hostname' => 'nullable|string|max:100',
            'ip_address' => 'nullable|string|max:50',
            'asset_id' => 'nullable|string|max:100',
            'installation_date' => 'nullable|date',
            'status' => 'required|in:active,maintenance,decommissioned',
            'notes' => 'nullable|string',
        ]);

        $printer = Printer::create($data);
        AuditLog::record('create_printer', 'Printer', $printer->id, null, $printer->toArray());

        return response()->json($printer->load(['company', 'location', 'model.category']), 201);
    }

    public function show(Request $request, Printer $printer): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$printer->company_id) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $printer->load(['company', 'location', 'model.category', 'serviceHistories.employee', 'serviceHistories.serviceReport']);
        return response()->json($printer);
    }

    public function update(Request $request, Printer $printer): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'company_id' => 'sometimes|required|exists:companies,id',
            'location_id' => 'sometimes|required|exists:locations,id',
            'printer_model_id' => 'sometimes|required|exists:printer_models,id',
            'serial_number' => "sometimes|required|string|max:100|unique:printers,serial_number,{$printer->id}",
            'hostname' => 'nullable|string|max:100',
            'ip_address' => 'nullable|string|max:50',
            'asset_id' => 'nullable|string|max:100',
            'installation_date' => 'nullable|date',
            'status' => 'sometimes|required|in:active,maintenance,decommissioned',
            'notes' => 'nullable|string',
        ]);

        $old = $printer->toArray();
        $printer->update($data);
        AuditLog::record('update_printer', 'Printer', $printer->id, $old, $printer->toArray());

        return response()->json($printer->load(['company', 'location', 'model.category']));
    }

    public function destroy(Request $request, Printer $printer): JsonResponse
    {
        if (!$request->user()->hasPermission('printers.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasHistories = $printer->serviceHistories()->exists();

        if ($hasHistories && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Printer has recorded service history. Pass force=true to delete.',
                'has_relations' => true,
            ], 422);
        }

        $old = $printer->toArray();
        $printer->delete();
        AuditLog::record('delete_printer', 'Printer', $printer->id, $old, null);

        return response()->json(['message' => 'Printer deleted successfully']);
    }

    /**
     * Get compatible parts approved for this printer instance.
     */
    public function compatibleParts(Request $request, Printer $printer): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$printer->company_id) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $partCategoryId = $request->filled('part_category_id') ? (int)$request->part_category_id : null;
        $stockLocationId = $request->filled('stock_location_id') ? (int)$request->stock_location_id : null;

        $parts = $this->compatibilityService->getCompatiblePartsForPrinter($printer, $partCategoryId, $stockLocationId);
        return response()->json($parts);
    }

    /**
     * Get printer service history timeline.
     */
    public function history(Request $request, Printer $printer): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$printer->company_id) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $history = $printer->serviceHistories()
            ->with(['employee', 'serviceReport'])
            ->orderBy('service_date', 'desc')
            ->get();

        return response()->json($history);
    }
}
