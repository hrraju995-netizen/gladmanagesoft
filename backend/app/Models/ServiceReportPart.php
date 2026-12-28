<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServiceReportPart extends Model
{
    use HasFactory;

    protected $fillable = [
        'service_report_printer_id',
        'part_id',
        'stock_location_id',
        'quantity',
        'status',
    ];

    public function reportPrinter()
    {
        return $this->belongsTo(ServiceReportPrinter::class, 'service_report_printer_id');
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }

    public function stockLocation()
    {
        return $this->belongsTo(StockLocation::class);
    }
}
