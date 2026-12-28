<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ServiceWorkCatalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceWorkCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ServiceWorkCatalog::orderBy('sort_order')->orderBy('name');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('settings.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:service_work_catalogs,code',
            'description' => 'nullable|string',
            'category' => 'required|string|max:100',
            'sort_order' => 'required|integer|min:0',
            'status' => 'required|in:active,inactive',
        ]);

        $item = ServiceWorkCatalog::create($data);
        AuditLog::record('create_service_work_catalog', 'ServiceWorkCatalog', $item->id, null, $item->toArray());

        return response()->json($item, 201);
    }

    public function show(ServiceWorkCatalog $serviceWorkCatalog): JsonResponse
    {
        return response()->json($serviceWorkCatalog);
    }

    public function update(Request $request, ServiceWorkCatalog $serviceWorkCatalog): JsonResponse
    {
        if (!$request->user()->hasPermission('settings.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => "sometimes|required|string|max:50|unique:service_work_catalogs,code,{$serviceWorkCatalog->id}",
            'description' => 'nullable|string',
            'category' => 'sometimes|required|string|max:100',
            'sort_order' => 'sometimes|required|integer|min:0',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $serviceWorkCatalog->toArray();
        $serviceWorkCatalog->update($data);
        AuditLog::record('update_service_work_catalog', 'ServiceWorkCatalog', $serviceWorkCatalog->id, $old, $serviceWorkCatalog->toArray());

        return response()->json($serviceWorkCatalog);
    }

    public function destroy(Request $request, ServiceWorkCatalog $serviceWorkCatalog): JsonResponse
    {
        if (!$request->user()->hasPermission('settings.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $old = $serviceWorkCatalog->toArray();
        $serviceWorkCatalog->delete();
        AuditLog::record('delete_service_work_catalog', 'ServiceWorkCatalog', $serviceWorkCatalog->id, $old, null);

        return response()->json(['message' => 'Service activity deleted successfully']);
    }
}
