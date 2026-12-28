<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrinterCategoryPartCompatibility extends Model
{
    use HasFactory;

    protected $fillable = [
        'printer_category_id',
        'part_id',
        'notes',
    ];

    public function category()
    {
        return $this->belongsTo(PrinterCategory::class, 'printer_category_id');
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }
}
