<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'address',
        'contact_person',
        'contact_phone',
        'contact_email',
        'status',
    ];

    public function locations()
    {
        return $this->hasMany(Location::class);
    }

    public function printers()
    {
        return $this->hasMany(Printer::class);
    }

    public function employees()
    {
        return $this->hasMany(Employee::class);
    }

    public function serviceReports()
    {
        return $this->hasMany(ServiceReport::class);
    }
}
