<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServiceReportPrinter extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_report_id',
        'printer_id',
        'serial_number_override',
        'hostname_override',
        'problem_complaint',
        'work_performed_details',
        'findings_test_results',
        'recommendations',
        'service_history_note',
    ];

    public function serviceReport()
    {
        return $this->belongsTo(ServiceReport::class);
    }

    public function printer()
    {
        return $this->belongsTo(Printer::class);
    }

    public function parts()
    {
        return $this->hasMany(ServiceReportPart::class);
    }

    public function workItems()
    {
        return $this->hasMany(ServiceReportWorkItem::class);
    }
}
