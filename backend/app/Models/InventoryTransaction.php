<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InventoryTransaction extends Model
{
    use HasFactory;

    protected $fillable = [
        'transaction_type',
        'stock_location_id',
        'part_id',
        'quantity',
        'on_hand_before',
        'on_hand_after',
        'reserved_before',
        'reserved_after',
        'reference_type',
        'reference_id',
        'idempotency_key',
        'notes',
        'created_by',
    ];

    public function stockLocation()
    {
        return $this->belongsTo(StockLocation::class);
    }

    public function part()
    {
        return $this->belongsTo(Part::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
