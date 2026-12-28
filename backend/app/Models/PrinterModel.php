<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrinterModel extends Model
{
    use HasFactory;

    protected $fillable = [
        'brand',
        'model_name',
        'printer_category_id',
        'specifications',
        'notes',
        'status',
    ];

    public function category()
    {
        return $this->belongsTo(PrinterCategory::class, 'printer_category_id');
    }

    public function printers()
    {
        return $this->hasMany(Printer::class);
    }

    public function modelCompatibilities()
    {
        return $this->hasMany(PrinterModelPartCompatibility::class);
    }
}
