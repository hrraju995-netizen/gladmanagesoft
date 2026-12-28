<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrinterCategory extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'description',
        'status',
    ];

    public function models()
    {
        return $this->hasMany(PrinterModel::class);
    }

    public function compatibleParts()
    {
        return $this->belongsToMany(Part::class, 'printer_category_part_compatibilities');
    }
}
