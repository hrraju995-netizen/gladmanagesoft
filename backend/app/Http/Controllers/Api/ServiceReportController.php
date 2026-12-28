<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ReportAttachment;
use App\Models\ServiceReport;
use App\Services\ReportExportService;
use App\Services\ServiceReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class ServiceReportController extends Controller
{
    protected ServiceReportService $reportService;
    protected ReportExportService $exportService;

    public function __construct(ServiceReportService $reportService, ReportExportService $exportService)
    {
        $this->reportService = $reportService;
        $this->exportService = $exportService;
    }

    protected function canAccessReport($user, ServiceReport $serviceReport): bool
    {
        if (!$user) {
            return false;
        }
        if ($user->role?->name === 'viewer' && $user->company_id && (int)$user->company_id !== (int)$serviceReport->company_id) {
            return false;
        }
        return true;
    }

    /**
     * Build scoped query with all filters.
     */
    protected function buildQuery(Request $request)
    {
        $user = $request->user();
        $query = ServiceReport::with([
            'company',
            'location',
            'employee',
            'submitter',
            'approver',
            'reportPrinters.printer.model.category',
            'reportPrinters.parts.part.category',
            'reportPrinters.workItems.workCatalog',
            'attachments',
        ])->orderBy('created_at', 'desc');

        // Multi-tenant check: viewers only see their own company
        if ($user && $user->role?->name === 'viewer' && $user->company_id) {
            $query->where('company_id', $user->company_id);
        }

        if ($request->filled('company_id')) {
            $query->where('company_id', $request->company_id);
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->location_id);
        }

        if ($request->filled('employee_id')) {
            $query->where('employee_id', $request->employee_id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('date_from')) {
            $query->where('service_date', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->where('service_date', '<=', $request->date_to);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = \Illuminate\Support\Facades\DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('report_number', $like, "%{$s}%")
                  ->orWhereHas('company', fn($cq) => $cq->where('name', $like, "%{$s}%"))
                  ->orWhereHas('location', fn($lq) => $lq->where('name', $like, "%{$s}%"))
                  ->orWhereHas('employee', fn($eq) => $eq->where('name', $like, "%{$s}%"))
                  ->orWhereHas('reportPrinters.printer', function ($pq) use ($s, $like) {
                      $pq->where('name', $like, "%{$s}%")
                         ->orWhere('serial_number', $like, "%{$s}%")
                         ->orWhere('hostname', $like, "%{$s}%")
                         ->orWhere('asset_id', $like, "%{$s}%");
                  });
            });
        }

        if ($request->filled('part_id')) {
            $query->whereHas('reportPrinters.parts', fn($pq) => $pq->where('part_id', $request->part_id));
        }

        if ($request->filled('printer_id')) {
            $query->whereHas('reportPrinters', fn($rpq) => $rpq->where('printer_id', $request->printer_id));
        }

        if ($request->filled('printer_model_id')) {
            $query->whereHas('reportPrinters.printer', fn($rpq) => $rpq->where('printer_model_id', $request->printer_model_id));
        }

        return $query;
    }

    public function index(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('service_reports.view')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $reports = $this->buildQuery($request)->paginate(15);
        return response()->json($reports);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'company_id' => 'required|exists:companies,id',
            'employee_id' => 'required|exists:employees,id',
            'location_id' => 'required|exists:locations,id',
            'service_date' => 'required|date',
            'start_time' => 'nullable|string|max:20',
            'save_as_draft' => 'nullable|boolean',
            'overall_visit_note' => 'nullable|string',
            'printers' => 'required|array|min:1',
            'printers.*.printer_id' => 'required|exists:printers,id',
            'printers.*.serial_number_override' => 'nullable|string|max:100',
            'printers.*.hostname_override' => 'nullable|string|max:100',
            'printers.*.problem_complaint' => 'nullable|string',
            'printers.*.work_performed_details' => 'nullable|string',
            'printers.*.findings_test_results' => 'nullable|string',
            'printers.*.recommendations' => 'nullable|string',
            'printers.*.service_history_note' => 'nullable|string',
            'printers.*.work_catalog_ids' => 'nullable|array',
            'printers.*.work_catalog_ids.*' => 'exists:service_work_catalogs,id',
            'printers.*.parts' => 'nullable|array',
            'printers.*.parts.*.part_id' => 'required_with:printers.*.parts|exists:parts,id',
            'printers.*.parts.*.quantity' => 'required_with:printers.*.parts|integer|min:1',
            'printers.*.parts.*.stock_location_id' => 'nullable|exists:stock_locations,id',
        ]);

        $report = $this->reportService->submitServiceReport($data, $request->user());

        return response()->json($report->load([
            'company',
            'location',
            'employee',
            'reportPrinters.printer.model.category',
            'reportPrinters.parts.part',
            'reportPrinters.workItems.workCatalog',
            'attachments',
        ]), 201);
    }

    public function update(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        if (!$this->canAccessReport($request->user(), $serviceReport)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'company_id' => 'required|exists:companies,id',
            'employee_id' => 'required|exists:employees,id',
            'location_id' => 'required|exists:locations,id',
            'service_date' => 'required|date',
            'start_time' => 'nullable|string|max:20',
            'save_as_draft' => 'nullable|boolean',
            'overall_visit_note' => 'nullable|string',
            'printers' => 'required|array|min:1',
            'printers.*.printer_id' => 'required|exists:printers,id',
            'printers.*.serial_number_override' => 'nullable|string|max:100',
            'printers.*.hostname_override' => 'nullable|string|max:100',
            'printers.*.problem_complaint' => 'nullable|string',
            'printers.*.work_performed_details' => 'nullable|string',
            'printers.*.findings_test_results' => 'nullable|string',
            'printers.*.recommendations' => 'nullable|string',
            'printers.*.service_history_note' => 'nullable|string',
            'printers.*.work_catalog_ids' => 'nullable|array',
            'printers.*.work_catalog_ids.*' => 'exists:service_work_catalogs,id',
            'printers.*.parts' => 'nullable|array',
            'printers.*.parts.*.part_id' => 'required_with:printers.*.parts|exists:parts,id',
            'printers.*.parts.*.quantity' => 'required_with:printers.*.parts|integer|min:1',
            'printers.*.parts.*.stock_location_id' => 'nullable|exists:stock_locations,id',
        ]);

        $updated = $this->reportService->updateReport($serviceReport, $data, $request->user());
        return response()->json($updated);
    }

    public function show(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        if (!$request->user()->hasPermission('service_reports.view') || !$this->canAccessReport($request->user(), $serviceReport)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $serviceReport->load([
            'company',
            'location',
            'employee',
            'submitter',
            'approver',
            'reportPrinters.printer.model.category',
            'reportPrinters.parts.part.category',
            'reportPrinters.workItems.workCatalog',
            'reservations.part',
            'attachments.uploader',
        ]);

        return response()->json($serviceReport);
    }

    public function approve(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        $user = $request->user();

        if (!$user->canApproveReports()) {
            return response()->json(['message' => 'Unauthorized. Only Service Managers or Super Admins can approve reports.'], 403);
        }

        $approved = $this->reportService->approveReport($serviceReport, $user);
        return response()->json([
            'message' => "Report {$approved->report_number} successfully approved. Inventory consumed.",
            'report' => $approved,
        ]);
    }

    public function reject(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        $user = $request->user();

        if (!$user->hasPermission('service_reports.reject')) {
            return response()->json(['message' => 'Unauthorized. You do not have permission to reject reports.'], 403);
        }

        $request->validate([
            'reason' => 'required|string|min:5|max:1000',
        ]);

        $rejected = $this->reportService->rejectReport($serviceReport, $user, $request->reason);
        return response()->json([
            'message' => "Report {$rejected->report_number} has been rejected. Reservations released.",
            'report' => $rejected,
        ]);
    }

    public function correction(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        $user = $request->user();

        if (!$user->hasPermission('service_reports.reject')) {
            return response()->json(['message' => 'Unauthorized. You do not have permission to request corrections.'], 403);
        }

        $request->validate([
            'notes' => 'required|string|min:5|max:1000',
        ]);

        $report = $this->reportService->requestCorrection($serviceReport, $user, $request->notes);
        return response()->json([
            'message' => "Report {$report->report_number} returned for correction.",
            'report' => $report,
        ]);
    }

    public function uploadAttachment(Request $request, ServiceReport $serviceReport): JsonResponse
    {
        $user = $request->user();
        if (!$this->canAccessReport($user, $serviceReport) || (!$user->hasPermission('service_reports.create') && !$user->isServiceManager())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $request->validate([
            'file' => 'required|file|mimes:jpg,jpeg,png,webp,pdf|max:10240',
        ]);

        $file = $request->file('file');
        $safeName = time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
        $path = $file->storeAs('report_attachments', $safeName, 'public');

        $attachment = ReportAttachment::create([
            'service_report_id' => $serviceReport->id,
            'file_name' => $file->getClientOriginalName(),
            'file_path' => asset('storage/' . $path),
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
            'uploaded_by' => $user->id,
        ]);

        AuditLog::record('upload_attachment', 'ServiceReport', $serviceReport->id, null, [
            'attachment_id' => $attachment->id,
            'file_name' => $attachment->file_name,
        ]);

        return response()->json($attachment->load('uploader'), 201);
    }

    public function deleteAttachment(Request $request, ServiceReport $serviceReport, ReportAttachment $attachment): JsonResponse
    {
        $user = $request->user();
        if ((int)$attachment->service_report_id !== (int)$serviceReport->id) {
            return response()->json(['message' => 'Attachment does not belong to this report.'], 404);
        }

        if (!$this->canAccessReport($user, $serviceReport) || ((int)$attachment->uploaded_by !== (int)$user->id && !$user->isServiceManager())) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $marker = '/storage/';
        $pos = strpos($attachment->file_path, $marker);
        if ($pos !== false) {
            $relPath = substr($attachment->file_path, $pos + strlen($marker));
            Storage::disk('public')->delete($relPath);
        }

        $old = $attachment->toArray();
        $attachment->delete();

        AuditLog::record('delete_attachment', 'ServiceReport', $serviceReport->id, $old, null);

        return response()->json(['message' => 'Attachment deleted successfully.']);
    }

    public function exportCsv(Request $request): Response
    {
        $query = $this->buildQuery($request);
        return $this->exportService->exportCsv($query);
    }

    public function exportExcel(Request $request): Response
    {
        $query = $this->buildQuery($request);
        return $this->exportService->exportExcel($query);
    }

    public function printable(Request $request, ServiceReport $serviceReport): Response
    {
        if (!$this->canAccessReport($request->user(), $serviceReport)) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $html = $this->exportService->generatePrintableHtml($serviceReport);
        return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }
}
