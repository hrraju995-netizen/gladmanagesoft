<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryBalance extends Model
{
    use HasFactory;

    protected $fillable = [
        'stock_location_id',
        'part_id',
        'on_hand_quantity',
        'reserved_quantity',
    ];

    protected $appends = ['available_quantity'];

    public function stockLocation()
    {
        return $this->belongsTo(StockLocation::class);
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }

    public function getAvailableQuantityAttribute(): int
    {
        return max(0, (int)$this->on_hand_quantity - (int)$this->reserved_quantity);
    }
}
