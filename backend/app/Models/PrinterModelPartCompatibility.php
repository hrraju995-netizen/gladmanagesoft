<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrinterModelPartCompatibility extends Model
{
    use HasFactory;

    protected $fillable = [
        'printer_model_id',
        'part_id',
        'is_allowed',
        'notes',
    ];

    protected $casts = [
        'is_allowed' => 'boolean',
    ];

    public function model()
    {
        return $this->belongsTo(PrinterModel::class, 'printer_model_id');
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }
}
