<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Employee;
use App\Models\Part;
use App\Models\Printer;
use App\Models\ServiceReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SearchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string)$request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json([
                'printers' => [],
                'reports' => [],
                'parts' => [],
                'companies' => [],
                'employees' => [],
            ]);
        }

        $user = $request->user();
        $isViewer = $user && $user->role?->name === 'viewer';
        $viewerCompanyId = $isViewer ? $user->company_id : null;
        $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
        $term = "%{$q}%";

        // Printers
        $printers = [];
        if ($user->hasPermission('printers.view') || $user->isSuperAdmin()) {
            $pq = Printer::with(['company:id,name', 'location:id,name'])
                ->select(['id', 'name', 'company_id', 'location_id', 'serial_number', 'hostname', 'ip_address', 'asset_id', 'status']);
            if ($viewerCompanyId) {
                $pq->where('company_id', $viewerCompanyId);
            }
            $printers = $pq->where(function ($sub) use ($like, $term) {
                $sub->where('name', $like, $term)
                    ->orWhere('serial_number', $like, $term)
                    ->orWhere('hostname', $like, $term)
                    ->orWhere('ip_address', $like, $term)
                    ->orWhere('asset_id', $like, $term);
            })->limit(5)->get();
        }

        // Service Reports
        $reports = [];
        if ($user->hasPermission('service_reports.view') || $user->isSuperAdmin()) {
            $rq = ServiceReport::with(['company:id,name', 'employee:id,name'])
                ->select(['id', 'report_number', 'company_id', 'employee_id', 'status', 'service_date']);
            if ($viewerCompanyId) {
                $rq->where('company_id', $viewerCompanyId);
            }
            $reports = $rq->where(function ($sub) use ($like, $term) {
                $sub->where('report_number', $like, $term)
                    ->orWhereHas('company', fn($c) => $c->where('name', $like, $term))
                    ->orWhereHas('employee', fn($e) => $e->where('name', $like, $term));
            })->orderBy('created_at', 'desc')->limit(5)->get();
        }

        // Parts
        $parts = [];
        if ($user->hasPermission('inventory.view') || $user->hasPermission('parts.manage') || $user->isSuperAdmin()) {
            $parts = Part::select(['id', 'part_name', 'part_code', 'unit_of_measurement', 'reorder_level'])
                ->where(function ($sub) use ($like, $term) {
                    $sub->where('part_name', $like, $term)
                        ->orWhere('part_code', $like, $term)
                        ->orWhere('brand', $like, $term);
                })->limit(5)->get();
        }

        // Companies
        $companies = [];
        if ($user->hasPermission('companies.manage') || $user->isSuperAdmin()) {
            $companies = Company::select(['id', 'name', 'code', 'contact_person'])
                ->where(function ($sub) use ($like, $term) {
                    $sub->where('name', $like, $term)
                        ->orWhere('code', $like, $term)
                        ->orWhere('contact_person', $like, $term);
                })->limit(5)->get();
        }

        // Employees / Technicians
        $employees = [];
        if ($user->hasPermission('personnel.manage') || $user->isSuperAdmin()) {
            $employees = Employee::select(['id', 'name', 'employee_id', 'role_title', 'phone'])
                ->where(function ($sub) use ($like, $term) {
                    $sub->where('name', $like, $term)
                        ->orWhere('employee_id', $like, $term)
                        ->orWhere('role_title', $like, $term)
                        ->orWhere('phone', $like, $term);
                })->limit(5)->get();
        }

        return response()->json([
            'printers' => $printers,
            'reports' => $reports,
            'parts' => $parts,
            'companies' => $companies,
            'employees' => $employees,
        ]);
    }
}
