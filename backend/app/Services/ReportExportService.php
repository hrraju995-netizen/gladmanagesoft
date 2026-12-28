<?php

namespace App\Services;

use App\Models\ServiceReport;
use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportExportService
{
    /**
     * Export service reports to CSV.
     */
    public function exportCsv(Builder $query): StreamedResponse
    {
        $filename = 'service_reports_' . date('Ymd_His') . '.csv';

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Pragma' => 'no-cache',
            'Cache-Control' => 'must-revalidate, post-check=0, pre-check=0',
            'Expires' => '0',
        ];

        return response()->stream(function () use ($query) {
            $handle = fopen('php://output', 'w');
            // Write UTF-8 BOM for Excel compatibility
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            fputcsv($handle, [
                'Report Number',
                'Status',
                'Service Date',
                'Company Name',
                'Location',
                'Technician',
                'Printer Count',
                'Printers Serviced',
                'Parts Used Summary',
                'Submitted At',
                'Approved At',
                'Visit Notes'
            ]);

            $query->chunk(100, function ($reports) use ($handle) {
                foreach ($reports as $r) {
                    $printerNames = $r->reportPrinters->map(function ($rp) {
                        return $rp->printer?->name . ' (' . ($rp->printer?->serial_number ?? 'N/A') . ')';
                    })->implode('; ');

                    $partsSummary = $r->reportPrinters->flatMap(function ($rp) {
                        return $rp->parts->map(function ($p) {
                            return ($p->part?->part_name ?? 'Part') . ' x' . $p->quantity;
                        });
                    })->implode('; ');

                    fputcsv($handle, [
                        $r->report_number,
                        strtoupper($r->status),
                        $r->service_date ? $r->service_date->format('Y-m-d') : '',
                        $r->company?->name ?? 'N/A',
                        $r->location?->name ?? 'N/A',
                        $r->employee?->name ?? 'N/A',
                        $r->reportPrinters->count(),
                        $printerNames,
                        $partsSummary ?: 'None',
                        $r->submitted_at ? $r->submitted_at->format('Y-m-d H:i') : '',
                        $r->approved_at ? $r->approved_at->format('Y-m-d H:i') : '',
                        $r->overall_visit_note ?? '',
                    ]);
                }
            });

            fclose($handle);
        }, 200, $headers);
    }

    /**
     * Export service reports to Excel compatible XML format.
     */
    public function exportExcel(Builder $query): StreamedResponse
    {
        $filename = 'service_reports_' . date('Ymd_His') . '.xls';

        $headers = [
            'Content-Type' => 'application/vnd.ms-excel; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ];

        return response()->stream(function () use ($query) {
            echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
            echo "<Workbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\" xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\">\n";
            echo "  <Worksheet ss:Name=\"Service Reports\">\n";
            echo "    <Table>\n";
            echo "      <Row ss:StyleID=\"Header\">\n";
            foreach (['Report Number', 'Status', 'Date', 'Company', 'Location', 'Technician', 'Printers Serviced', 'Parts Used', 'Visit Note'] as $h) {
                echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($h) . "</Data></Cell>\n";
            }
            echo "      </Row>\n";

            $query->chunk(100, function ($reports) {
                foreach ($reports as $r) {
                    $printers = $r->reportPrinters->map(fn($rp) => $rp->printer?->name)->implode(', ');
                    $parts = $r->reportPrinters->flatMap(fn($rp) => $rp->parts->map(fn($p) => ($p->part?->part_code ?? '') . ' x' . $p->quantity))->implode(', ');

                    echo "      <Row>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($r->report_number) . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars(strtoupper($r->status)) . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . ($r->service_date ? $r->service_date->format('Y-m-d') : '') . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($r->company?->name ?? '') . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($r->location?->name ?? '') . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($r->employee?->name ?? '') . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($printers) . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($parts ?: 'None') . "</Data></Cell>\n";
                    echo "        <Cell><Data ss:Type=\"String\">" . htmlspecialchars($r->overall_visit_note ?? '') . "</Data></Cell>\n";
                    echo "      </Row>\n";
                }
            });

            echo "    </Table>\n";
            echo "  </Worksheet>\n";
            echo "</Workbook>\n";
        }, 200, $headers);
    }

    /**
     * Generate HTML printable document for a single service report (for PDF rendering or printing).
     */
    public function generatePrintableHtml(ServiceReport $report): string
    {
        $report->loadMissing([
            'company',
            'location',
            'employee',
            'submitter',
            'approver',
            'reportPrinters.printer.model.category',
            'reportPrinters.parts.part',
            'reportPrinters.workItems.workCatalog',
        ]);

        $statusColor = match ($report->status) {
            'approved' => '#16a34a',
            'submitted' => '#2563eb',
            'rejected' => '#dc2626',
            'correction_required' => '#d97706',
            default => '#6b7280',
        };

        $printersHtml = '';
        foreach ($report->reportPrinters as $index => $rp) {
            $p = $rp->printer;
            $partsRows = '';
            if ($rp->parts->count() > 0) {
                foreach ($rp->parts as $partItem) {
                    $partCode = e($partItem->part?->part_code ?? '');
                    $partName = e($partItem->part?->part_name ?? '');
                    $partQty = (int)$partItem->quantity;
                    $partUom = e($partItem->part?->unit_of_measurement ?? '');
                    $partStatus = e($partItem->status ?? '');
                    $partsRows .= "<tr>
                        <td style='padding: 6px 10px; border-bottom: 1px solid #e5e7eb;'>{$partCode}</td>
                        <td style='padding: 6px 10px; border-bottom: 1px solid #e5e7eb;'>{$partName}</td>
                        <td style='padding: 6px 10px; border-bottom: 1px solid #e5e7eb; text-align: center;'>{$partQty} {$partUom}</td>
                        <td style='padding: 6px 10px; border-bottom: 1px solid #e5e7eb; text-align: center;'><span style='font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #f3f4f6;'>{$partStatus}</span></td>
                    </tr>";
                }
            } else {
                $partsRows = "<tr><td colspan='4' style='padding: 8px 10px; color: #6b7280; font-style: italic; border-bottom: 1px solid #e5e7eb;'>No replacement parts used during this visit.</td></tr>";
            }

            $workTags = '';
            foreach ($rp->workItems as $wi) {
                $wiName = e($wi->workCatalog?->name ?? '');
                $workTags .= "<span style='display: inline-block; background: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 12px; font-size: 11px; margin-right: 6px; margin-bottom: 4px;'>✓ {$wiName}</span>";
            }

            $printerName = e($p->name ?? '');
            $modelName = e($p->model?->model_name ?? '');
            $catName = e($p->category_name ?? ($p->model?->category?->name ?? ''));
            $serialEsc = e($rp->serial_number_override ?: ($p->serial_number ?? 'N/A'));
            $hostEsc = e($rp->hostname_override ?: ($p->hostname ?: 'N/A'));
            $ipEsc = e($p->ip_address ?: 'N/A');
            $assetEsc = e($p->asset_id ?: 'N/A');

            $printersHtml .= "
            <div style='margin-bottom: 24px; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; page-break-inside: avoid;'>
                <div style='background: #f8fafc; padding: 10px 16px; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center;'>
                    <h3 style='margin: 0; font-size: 15px; color: #1e293b;'>Printer #" . ($index + 1) . ": {$printerName}</h3>
                    <span style='font-size: 12px; color: #475569;'>Model: <strong>{$modelName}</strong> ({$catName})</span>
                </div>
                <div style='padding: 14px 16px;'>
                    <div style='display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; font-size: 12px; margin-bottom: 14px;'>
                        <div><span style='color: #64748b;'>Serial Number:</span><br><strong>{$serialEsc}</strong></div>
                        <div><span style='color: #64748b;'>Hostname:</span><br><strong>{$hostEsc}</strong></div>
                        <div><span style='color: #64748b;'>IP Address:</span><br><strong>{$ipEsc}</strong></div>
                        <div><span style='color: #64748b;'>Asset ID:</span><br><strong>{$assetEsc}</strong></div>
                    </div>

                    <div style='margin-bottom: 12px;'>
                        <div style='font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px;'>Work Performed Checklist</div>
                        <div>" . ($workTags ?: '<span style=\"color:#94a3b8;\">Standard inspection</span>') . "</div>
                    </div>

                    <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 12px; margin-bottom: 12px;'>
                        <div style='background: #fafafa; padding: 8px 10px; border-radius: 6px;'>
                            <strong style='color: #334155;'>Reported Issue:</strong><br>
                            <span style='color: #475569;'>" . htmlspecialchars($rp->problem_complaint ?: 'Routine Maintenance') . "</span>
                        </div>
                        <div style='background: #fafafa; padding: 8px 10px; border-radius: 6px;'>
                            <strong style='color: #334155;'>Actions & Resolution:</strong><br>
                            <span style='color: #475569;'>" . htmlspecialchars($rp->work_performed_details ?: 'Cleaned, inspected, and calibrated.') . "</span>
                        </div>
                    </div>

                    <div style='background: #eff6ff; border-left: 3px solid #3b82f6; padding: 8px 12px; border-radius: 4px; font-size: 12px; margin-bottom: 14px;'>
                        <strong style='color: #1e40af;'>Service History Log Entry:</strong><br>
                        <span style='color: #1e3a8a;'>" . htmlspecialchars($rp->service_history_note) . "</span>
                    </div>

                    <div>
                        <div style='font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 6px;'>Parts Consumed</div>
                        <table style='width: 100%; border-collapse: collapse; font-size: 12px;'>
                            <thead>
                                <tr style='background: #f1f5f9; text-align: left; color: #475569;'>
                                    <th style='padding: 6px 10px;'>Code</th>
                                    <th style='padding: 6px 10px;'>Part Description</th>
                                    <th style='padding: 6px 10px; text-align: center;'>Qty</th>
                                    <th style='padding: 6px 10px; text-align: center;'>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {$partsRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>";
        }

        $reportNumEsc = e($report->report_number);
        $statusEsc = e($report->status);
        $companyNameEsc = e($report->company?->name ?? 'N/A');
        $locNameEsc = e($report->location?->name ?? 'N/A');
        $locAddrEsc = e($report->location?->address ?? '');
        $empNameEsc = e($report->employee?->name ?? 'N/A');
        $empIdEsc = e($report->employee?->employee_id ?? 'N/A');
        $empRoleEsc = e($report->employee?->role_title ?? '');
        $empPhoneEsc = e($report->employee?->phone ?? '');
        $approverNameEsc = e($report->approver?->name ?? 'Service Manager Signature');
        $startTimeLine = $report->start_time ? " | <strong>Time:</strong> " . e($report->start_time) : "";

        return "
<!DOCTYPE html>
<html>
<head>
    <meta charset='utf-8'>
    <title>Service Report {$reportNumEsc}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px; font-size: 13px; line-height: 1.5; }
        @media print { body { padding: 0; } @page { margin: 15mm; size: A4; } }
    </style>
</head>
<body>
    <div style='display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px;'>
        <div>
            <h1 style='margin: 0; font-size: 24px; color: #0f172a; letter-spacing: -0.5px;'>GLADE PRINTER SERVICE MANAGEMENT</h1>
            <div style='color: #64748b; font-size: 13px; margin-top: 4px;'>Official Service Completion & Certification Report</div>
        </div>
        <div style='text-align: right;'>
            <div style='font-size: 18px; font-weight: bold; color: #0f172a;'>{$reportNumEsc}</div>
            <div style='display: inline-block; padding: 4px 10px; border-radius: 4px; font-weight: bold; font-size: 12px; margin-top: 4px; color: #fff; background: {$statusColor}; text-transform: uppercase;'>
                {$statusEsc}
            </div>
        </div>
    </div>

    <div style='display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin-bottom: 24px;'>
        <div>
            <div style='font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;'>Customer Information</div>
            <div style='font-size: 14px; font-weight: bold; color: #1e293b; margin-top: 2px;'>{$companyNameEsc}</div>
            <div style='color: #475569; font-size: 12px;'>{$locNameEsc}</div>
            <div style='color: #64748b; font-size: 11px; margin-top: 2px;'>{$locAddrEsc}</div>
        </div>
        <div>
            <div style='font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;'>Assigned Technician</div>
            <div style='font-size: 14px; font-weight: bold; color: #1e293b; margin-top: 2px;'>{$empNameEsc}</div>
            <div style='color: #475569; font-size: 12px;'>ID: {$empIdEsc} | {$empRoleEsc}</div>
            <div style='color: #64748b; font-size: 11px; margin-top: 2px;'>Phone: {$empPhoneEsc}</div>
        </div>
        <div>
            <div style='font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold;'>Service Audit Timeline</div>
            <div style='color: #334155; font-size: 12px; margin-top: 2px;'><strong>Date:</strong> " . ($report->service_date ? $report->service_date->format('M d, Y') : 'N/A') . "{$startTimeLine}</div>
            <div style='color: #64748b; font-size: 11px;'>Submitted: " . ($report->submitted_at ? $report->submitted_at->format('M d, Y H:i') : 'Draft') . "</div>
            <div style='color: #64748b; font-size: 11px;'>Approved: " . ($report->approved_at ? $report->approved_at->format('M d, Y H:i') : 'Pending Approval') . "</div>
        </div>
    </div>

    " . ($report->overall_visit_note ? "
    <div style='background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 20px;'>
        <strong style='color: #334155; font-size: 12px;'>Overall Visit Summary:</strong>
        <p style='margin: 4px 0 0; color: #475569; font-size: 12px;'>" . htmlspecialchars($report->overall_visit_note) . "</p>
    </div>" : "") . "

    <div style='margin-bottom: 24px;'>
        <h2 style='font-size: 16px; color: #0f172a; margin-bottom: 12px;'>Equipment Serviced (" . $report->reportPrinters->count() . " Units)</h2>
        {$printersHtml}
    </div>

    <div style='margin-top: 40px; padding-top: 20px; border-top: 1px dashed #cbd5e1; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; page-break-inside: avoid;'>
        <div>
            <div style='border-bottom: 1px solid #475569; height: 45px;'></div>
            <div style='margin-top: 6px; font-weight: bold; font-size: 12px;'>{$empNameEsc}</div>
            <div style='color: #64748b; font-size: 11px;'>Certified Service Technician</div>
        </div>
        <div>
            <div style='border-bottom: 1px solid #475569; height: 45px;'></div>
            <div style='margin-top: 6px; font-weight: bold; font-size: 12px;'>{$approverNameEsc}</div>
            <div style='color: #64748b; font-size: 11px;'>Authorized Service Approval</div>
        </div>
    </div>
</body>
</html>";
    }
}
