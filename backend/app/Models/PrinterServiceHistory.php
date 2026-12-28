<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrinterServiceHistory extends Model
{
    use HasFactory;

    protected $fillable = [
        'printer_id',
        'service_report_id',
        'service_report_printer_id',
        'service_date',
        'employee_id',
        'service_history_note',
        'parts_used_summary',
        'work_items_summary',
    ];

    protected $casts = [
        'service_date' => 'date',
    ];

    public function printer()
    {
        return $this->belongsTo(Printer::class);
    }

    public function serviceReport()
    {
        return $this->belongsTo(ServiceReport::class);
    }

    public function reportPrinter()
    {
        return $this->belongsTo(ServiceReportPrinter::class, 'service_report_printer_id');
    }

    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }
}
