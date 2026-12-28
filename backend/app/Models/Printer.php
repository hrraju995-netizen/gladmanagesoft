<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Printer extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'company_id',
        'location_id',
        'printer_model_id',
        'serial_number',
        'hostname',
        'ip_address',
        'asset_id',
        'installation_date',
        'status',
        'notes',
    ];

    protected $appends = ['category_name'];

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function location()
    {
        return $this->belongsTo(Location::class);
    }

    public function model()
    {
        return $this->belongsTo(PrinterModel::class, 'printer_model_id');
    }

    public function serviceHistories()
    {
        return $this->hasMany(PrinterServiceHistory::class)->orderBy('service_date', 'desc');
    }

    public function getCategoryNameAttribute(): ?string
    {
        return $this->model?->category?->name;
    }
}
