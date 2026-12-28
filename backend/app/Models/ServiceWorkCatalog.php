<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServiceWorkCatalog extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'description',
        'category',
        'sort_order',
        'status',
    ];

    public function workItems()
    {
        return $this->hasMany(ServiceReportWorkItem::class);
    }
}
