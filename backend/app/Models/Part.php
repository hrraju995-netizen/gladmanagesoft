<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Part extends Model
{
    use HasFactory;

    protected $fillable = [
        'part_name',
        'part_code',
        'part_category_id',
        'unit_of_measurement',
        'brand',
        'description',
        'reorder_level',
        'status',
    ];

    public function category()
    {
        return $this->belongsTo(PartCategory::class, 'part_category_id');
    }

    public function balances()
    {
        return $this->hasMany(InventoryBalance::class);
    }

    public function transactions()
    {
        return $this->hasMany(InventoryTransaction::class);
    }

    public function compatibleCategories()
    {
        return $this->belongsToMany(PrinterCategory::class, 'printer_category_part_compatibilities');
    }

    public function modelCompatibilities()
    {
        return $this->hasMany(PrinterModelPartCompatibility::class);
    }

    /**
     * Check if part is approved for a specific printer model.
     * Model-specific restrictions override category-level compatibility.
     */
    public function isCompatibleWithModel(PrinterModel $model): bool
    {
        // 1. Check explicit model-specific override
        $modelOverride = PrinterModelPartCompatibility::where('printer_model_id', $model->id)
            ->where('part_id', $this->id)
            ->first();

        if ($modelOverride !== null) {
            return (bool) $modelOverride->is_allowed;
        }

        // 2. Check category-level compatibility
        $categoryMatch = PrinterCategoryPartCompatibility::where('printer_category_id', $model->printer_category_id)
            ->where('part_id', $this->id)
            ->exists();

        return $categoryMatch;
    }
}
