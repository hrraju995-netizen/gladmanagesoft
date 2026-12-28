<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryReservation extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_report_id',
        'service_report_printer_id',
        'service_report_part_id',
        'stock_location_id',
        'part_id',
        'quantity',
        'status',
    ];

    public function serviceReport()
    {
        return $this->belongsTo(ServiceReport::class);
    }

    public function reportPrinter()
    {
        return $this->belongsTo(ServiceReportPrinter::class, 'service_report_printer_id');
    }

    public function reportPart()
    {
        return $this->belongsTo(ServiceReportPart::class, 'service_report_part_id');
    }

    public function stockLocation()
    {
        return $this->belongsTo(StockLocation::class);
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }
}
