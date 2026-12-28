<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'key',
        'value',
        'description',
    ];

    public static function get(string $key, $default = null)
    {
        $setting = self::where('key', $key)->first();
        if (!$setting) {
            return $default;
        }

        $val = $setting->value;
        if ($val === 'true') return true;
        if ($val === 'false') return false;
        return $val;
    }

    public static function set(string $key, $value, ?string $description = null): self
    {
        $stringVal = is_bool($value) ? ($value ? 'true' : 'false') : (string)$value;
        return self::updateOrCreate(
            ['key' => $key],
            ['value' => $stringVal, 'description' => $description]
        );
    }
}
