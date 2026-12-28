<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Employee;
use App\Models\InventoryTransaction;
use App\Models\Part;
use App\Models\Printer;
use App\Models\ServiceReport;
use App\Models\StockLocation;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function stats(Request $request): JsonResponse
    {
        $user = $request->user();
        $companyId = ($user && $user->role?->name === 'viewer') ? $user->company_id : null;

        $reportQuery = ServiceReport::query();
        $printerQuery = Printer::query();
        $companyQuery = Company::query();

        if ($companyId) {
            $reportQuery->where('company_id', $companyId);
            $printerQuery->where('company_id', $companyId);
            $companyQuery->where('id', $companyId);
        }

        $totalCompanies = $companyQuery->count();
        $totalPrinters = $printerQuery->count();
        $totalEmployees = Employee::where('active_status', true)->count();
        $reportsPending = (clone $reportQuery)->where('status', 'submitted')->count();
        $reportsCompleted = (clone $reportQuery)->where('status', 'approved')->count();
        $correctionCount = (clone $reportQuery)->where('status', 'correction_required')->count();

        // Fleet health breakdown
        $fleetHealth = [
            'active' => (clone $printerQuery)->where('status', 'active')->count(),
            'maintenance' => (clone $printerQuery)->where('status', 'maintenance')->count(),
            'decommissioned' => (clone $printerQuery)->where('status', 'decommissioned')->count(),
        ];

        // Status breakdown for analytics chart
        $statusBreakdown = [
            'approved' => $reportsCompleted,
            'submitted' => $reportsPending,
            'correction_required' => $correctionCount,
            'rejected' => (clone $reportQuery)->where('status', 'rejected')->count(),
            'draft' => (clone $reportQuery)->where('status', 'draft')->count(),
        ];

        // Last 6 months report trend
        $monthlyReports = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->subMonths($i);
            $start = $month->copy()->startOfMonth()->toDateString();
            $end = $month->copy()->endOfMonth()->toDateString();
            $count = (clone $reportQuery)
                ->whereBetween('service_date', [$start, $end])
                ->count();
            $approvedCount = (clone $reportQuery)
                ->whereBetween('service_date', [$start, $end])
                ->where('status', 'approved')
                ->count();
            $monthlyReports[] = [
                'label' => $month->format('M'),
                'year' => $month->format('Y'),
                'total' => $count,
                'approved' => $approvedCount,
            ];
        }

        // Calculate low-stock parts and stock totals
        $centralWarehouse = StockLocation::where('type', 'central_warehouse')->first()
            ?? StockLocation::where('status', 'active')->first();
        $centralWarehouseId = $centralWarehouse?->id;

        $allParts = Part::with('balances')->where('status', 'active')->get();
        $lowStockCount = 0;
        $lowStockList = [];
        $totalOnHandUnits = 0;
        $totalReservedUnits = 0;

        foreach ($allParts as $p) {
            $onHand = (int)$p->balances->sum('on_hand_quantity');
            $reserved = (int)$p->balances->sum('reserved_quantity');
            $avail = max(0, $onHand - $reserved);

            $totalOnHandUnits += $onHand;
            $totalReservedUnits += $reserved;

            if ($avail <= (int)$p->reorder_level) {
                $lowStockCount++;
                $whBal = $centralWarehouseId
                    ? $p->balances->firstWhere('stock_location_id', $centralWarehouseId)
                    : null;
                $lowStockList[] = [
                    'id' => $p->id,
                    'part_name' => $p->part_name,
                    'part_code' => $p->part_code,
                    'on_hand' => $onHand,
                    'available' => $avail,
                    'warehouse_on_hand' => (int)($whBal?->on_hand_quantity ?? 0),
                    'reorder_level' => (int)$p->reorder_level,
                    'unit' => $p->unit_of_measurement,
                ];
            }
        }

        usort($lowStockList, fn($a, $b) => $a['available'] <=> $b['available']);
        $lowStockList = array_slice($lowStockList, 0, 5);

        // Top 5 consumed parts from permanent transactions
        $topPartsUsed = InventoryTransaction::where('transaction_type', 'service_consumed')
            ->select('part_id', DB::raw('SUM(ABS(quantity)) as total_used'))
            ->groupBy('part_id')
            ->orderByDesc('total_used')
            ->with('part:id,part_name,part_code,unit_of_measurement')
            ->limit(5)
            ->get()
            ->map(fn($row) => [
                'part_id' => $row->part_id,
                'part_name' => $row->part?->part_name ?? 'Unknown Part',
                'part_code' => $row->part?->part_code ?? '',
                'unit' => $row->part?->unit_of_measurement ?? 'Units',
                'total_used' => (int)$row->total_used,
            ]);

        // Technician leaderboard
        $technicianLeaderboard = Employee::where('active_status', true)
            ->withCount([
                'serviceReports as approved_reports_count' => function ($q) use ($companyId) {
                    $q->where('status', 'approved');
                    if ($companyId) {
                        $q->where('company_id', $companyId);
                    }
                },
                'serviceReports as pending_reports_count' => function ($q) use ($companyId) {
                    $q->where('status', 'submitted');
                    if ($companyId) {
                        $q->where('company_id', $companyId);
                    }
                },
            ])
            ->orderByDesc('approved_reports_count')
            ->orderByDesc('pending_reports_count')
            ->limit(5)
            ->get()
            ->map(fn($emp) => [
                'id' => $emp->id,
                'name' => $emp->name,
                'employee_id' => $emp->employee_id,
                'role_title' => $emp->role_title,
                'approved_count' => (int)$emp->approved_reports_count,
                'pending_count' => (int)$emp->pending_reports_count,
            ]);

        // Pending reports queue for 1-click inline approvals on Dashboard
        $pendingReports = (clone $reportQuery)
            ->where('status', 'submitted')
            ->with([
                'company:id,name',
                'location:id,name',
                'employee:id,name,user_id',
                'reportPrinters.printer:id,name,serial_number',
                'reportPrinters.parts.part:id,part_name,part_code',
            ])
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $recentReports = (clone $reportQuery)
            ->with(['company', 'location', 'employee', 'reportPrinters.printer'])
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        $recentTransactions = InventoryTransaction::with(['stockLocation', 'part', 'user'])
            ->orderBy('created_at', 'desc')
            ->limit(6)
            ->get();

        return response()->json([
            'metrics' => [
                'total_companies' => $totalCompanies,
                'total_printers' => $totalPrinters,
                'total_employees' => $totalEmployees,
                'reports_pending_approval' => $reportsPending,
                'reports_completed' => $reportsCompleted,
                'low_stock_parts' => $lowStockCount,
                'total_on_hand_stock' => $totalOnHandUnits,
                'total_reserved_stock' => $totalReservedUnits,
                'total_available_stock' => max(0, $totalOnHandUnits - $totalReservedUnits),
            ],
            'correction_count' => $correctionCount,
            'central_warehouse_id' => $centralWarehouseId,
            'fleet_health' => $fleetHealth,
            'status_breakdown' => $statusBreakdown,
            'monthly_reports' => $monthlyReports,
            'low_stock_list' => $lowStockList,
            'top_parts_used' => $topPartsUsed,
            'technician_leaderboard' => $technicianLeaderboard,
            'pending_reports' => $pendingReports,
            'recent_reports' => $recentReports,
            'recent_transactions' => $recentTransactions,
        ]);
    }
}
