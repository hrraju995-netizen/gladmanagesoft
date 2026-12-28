<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Company;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompanyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Company::withCount(['locations', 'printers', 'employees'])->orderBy('name');

        // Multi-tenant check: if viewer is assigned to a specific company, restrict access
        if ($user && $user->role?->name === 'viewer' && $user->company_id) {
            $query->where('id', $user->company_id);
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
                  ->orWhere('contact_person', $like, "%{$s}%");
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
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:companies,code',
            'address' => 'nullable|string',
            'contact_person' => 'nullable|string|max:255',
            'contact_phone' => 'nullable|string|max:50',
            'contact_email' => 'nullable|email|max:255',
            'status' => 'required|in:active,inactive',
        ]);

        $company = Company::create($data);
        AuditLog::record('create_company', 'Company', $company->id, null, $company->toArray());

        return response()->json($company, 201);
    }

    public function show(Request $request, Company $company): JsonResponse
    {
        $user = $request->user();
        if ($user && $user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$company->id) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $company->load(['locations', 'printers.model.category', 'employees']);
        return response()->json($company);
    }

    public function update(Request $request, Company $company): JsonResponse
    {
        if (!$request->user()->hasPermission('companies.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => "sometimes|required|string|max:50|unique:companies,code,{$company->id}",
            'address' => 'nullable|string',
            'contact_person' => 'nullable|string|max:255',
            'contact_phone' => 'nullable|string|max:50',
            'contact_email' => 'nullable|email|max:255',
            'status' => 'sometimes|required|in:active,inactive',
        ]);

        $old = $company->toArray();
        $company->update($data);
        AuditLog::record('update_company', 'Company', $company->id, $old, $company->toArray());

        return response()->json($company);
    }

    public function destroy(Request $request, Company $company): JsonResponse
    {
        if (!$request->user()->hasPermission('companies.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasPrinters = $company->printers()->exists();
        $hasReports = $company->serviceReports()->exists();

        if (($hasPrinters || $hasReports) && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Cannot delete company with associated printers or service reports. Pass force=true to delete all associated records.',
                'has_relations' => true,
            ], 422);
        }

        $old = $company->toArray();
        $company->delete();
        AuditLog::record('delete_company', 'Company', $company->id, $old, null);

        return response()->json(['message' => 'Company deleted successfully']);
    }
}
