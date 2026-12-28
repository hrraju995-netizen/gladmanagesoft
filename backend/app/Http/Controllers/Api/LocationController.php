<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LocationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Location::with('company')->withCount('printers')->orderBy('name');

        if ($user && $user->role?->name === 'viewer' && $user->company_id) {
            $query->where('company_id', $user->company_id);
        }

        if ($request->filled('company_id')) {
            $query->where('company_id', $request->company_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('name', $like, "%{$s}%")
                  ->orWhere('code', $like, "%{$s}%")
                  ->orWhere('address', $like, "%{$s}%");
            });
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('companies.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'company_id' => 'required|exists:companies,id',
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50',
            'address' => 'nullable|string',
            'description' => 'nullable|string',
            'status' => 'required|in:active,inactive',
        ]);

        $exists = Location::where('company_id', $data['company_id'])
            ->where('code', $data['code'])
            ->exists();

        if ($exists) {
            return response()->json(['message' => 'Location code already exists for this company.'], 422);
        }

        $location = Location::create($data);
        AuditLog::record('create_location', 'Location', $location->id, null, $location->toArray());

        return response()->json($location->load('company'), 201);
    }

    public function show(Request $request, Location $location): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$location->company_id) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $location->load(['company', 'printers.model.category']);
        return response()->json($location);
    }

    public function update(Request $request, Location $location): JsonResponse
    {
        if (!$request->user()->hasPermission('companies.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'company_id' => 'sometimes|required|exists:companies,id',
            'name' => 'sometimes|required|string|max:255',
            'code' => 'sometimes|required|string|max:50',
            'address' => 'nullable|string',
            'description' => 'nullable|string',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $companyId = $data['company_id'] ?? $location->company_id;

        if (isset($data['code']) && ($data['code'] !== $location->code || $companyId !== $location->company_id)) {
            $exists = Location::where('company_id', $companyId)
                ->where('code', $data['code'])
                ->where('id', '!=', $location->id)
                ->exists();

            if ($exists) {
                return response()->json(['message' => 'Location code already exists for this company.'], 422);
            }
        }

        $old = $location->toArray();
        $location->update($data);
        AuditLog::record('update_location', 'Location', $location->id, $old, $location->toArray());

        return response()->json($location->load('company'));
    }

    public function destroy(Request $request, Location $location): JsonResponse
    {
        if (!$request->user()->hasPermission('companies.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasPrinters = $location->printers()->exists();
        $hasReports = $location->serviceReports()->exists();

        if (($hasPrinters || $hasReports) && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Cannot delete location with registered printers or service history. Pass force=true to delete.',
                'has_relations' => true,
            ], 422);
        }

        $old = $location->toArray();
        $location->delete();
        AuditLog::record('delete_location', 'Location', $location->id, $old, null);

        return response()->json(['message' => 'Location deleted successfully']);
    }
}
