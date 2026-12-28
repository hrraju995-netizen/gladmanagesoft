<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServiceReportWorkItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_report_printer_id',
        'service_work_catalog_id',
        'notes',
    ];

    public function reportPrinter()
    {
        return $this->belongsTo(ServiceReportPrinter::class, 'service_report_printer_id');
    }

    public function workCatalog()
    {
        return $this->belongsTo(ServiceWorkCatalog::class, 'service_work_catalog_id');
    }
}
