<?php

namespace App\Services;

use App\Models\Part;
use App\Models\Printer;
use App\Models\PrinterCategoryPartCompatibility;
use App\Models\PrinterModel;
use App\Models\PrinterModelPartCompatibility;
use App\Models\StockLocation;
use Illuminate\Support\Collection;

class CompatibilityService
{
    /**
     * Determine if a specific part is compatible with a printer model.
     * Model-level rule explicitly overrides category-level rule.
     */
    public function isPartCompatibleWithModel(int $partId, int $printerModelId): bool
    {
        // 1. Check model-specific override first
        $modelRule = PrinterModelPartCompatibility::where('printer_model_id', $printerModelId)
            ->where('part_id', $partId)
            ->first();

        if ($modelRule !== null) {
            return (bool)$modelRule->is_allowed;
        }

        // 2. Fall back to category-level compatibility
        $model = PrinterModel::find($printerModelId);
        if (!$model) {
            return true;
        }

        $hasCatMatch = PrinterCategoryPartCompatibility::where('printer_category_id', $model->printer_category_id)
            ->where('part_id', $partId)
            ->exists();

        if ($hasCatMatch) {
            return true;
        }

        // If category or model has specific rules defined, then this part is not permitted; otherwise allow active parts
        $hasAnyRules = PrinterCategoryPartCompatibility::where('printer_category_id', $model->printer_category_id)->exists()
            || PrinterModelPartCompatibility::where('printer_model_id', $printerModelId)->exists();

        return !$hasAnyRules;
    }

    /**
     * Get all compatible parts for a printer model, optionally filtered by part category and stock location.
     */
    public function getCompatiblePartsForModel(int $printerModelId, ?int $partCategoryId = null, ?int $stockLocationId = null): Collection
    {
        $model = PrinterModel::findOrFail($printerModelId);

        // Find explicitly allowed model parts
        $allowedModelPartIds = PrinterModelPartCompatibility::where('printer_model_id', $printerModelId)
            ->where('is_allowed', true)
            ->pluck('part_id')
            ->toArray();

        // Find explicitly blocked model parts
        $blockedModelPartIds = PrinterModelPartCompatibility::where('printer_model_id', $printerModelId)
            ->where('is_allowed', false)
            ->pluck('part_id')
            ->toArray();

        // Find category-level compatible parts
        $categoryPartIds = PrinterCategoryPartCompatibility::where('printer_category_id', $model->printer_category_id)
            ->pluck('part_id')
            ->toArray();

        // Combine: category parts MINUS blocked parts, PLUS explicitly allowed model parts
        $effectivePartIds = array_unique(array_merge(
            array_diff($categoryPartIds, $blockedModelPartIds),
            $allowedModelPartIds
        ));

        // Check if any compatibility rules exist at category or model level
        $hasAnyRules = PrinterCategoryPartCompatibility::where('printer_category_id', $model->printer_category_id)->exists()
            || PrinterModelPartCompatibility::where('printer_model_id', $printerModelId)->exists();

        // If rules exist and nothing is effectively allowed (e.g. all blocked), return empty collection!
        if ($hasAnyRules && empty($effectivePartIds)) {
            return collect([]);
        }

        $query = Part::with(['category', 'balances'])->where('status', 'active');

        if (!empty($effectivePartIds)) {
            $query->whereIn('id', $effectivePartIds);
        }

        if ($partCategoryId) {
            $query->where('part_category_id', $partCategoryId);
        }

        $parts = $query->get();

        // Attach stock information for each part at the specified location or aggregated
        return $parts->map(function (Part $part) use ($stockLocationId) {
            $onHand = 0;
            $reserved = 0;

            if ($stockLocationId) {
                $bal = $part->balances->firstWhere('stock_location_id', $stockLocationId);
                if ($bal) {
                    $onHand = (int)$bal->on_hand_quantity;
                    $reserved = (int)$bal->reserved_quantity;
                }
            } else {
                $onHand = (int)$part->balances->sum('on_hand_quantity');
                $reserved = (int)$part->balances->sum('reserved_quantity');
            }

            $part->available_stock = max(0, $onHand - $reserved);
            $part->on_hand_stock = $onHand;
            $part->reserved_stock = $reserved;

            return $part;
        });
    }

    /**
     * Get compatible parts for a registered printer instance.
     */
    public function getCompatiblePartsForPrinter(Printer $printer, ?int $partCategoryId = null, ?int $stockLocationId = null): Collection
    {
        return $this->getCompatiblePartsForModel($printer->printer_model_id, $partCategoryId, $stockLocationId);
    }
}
