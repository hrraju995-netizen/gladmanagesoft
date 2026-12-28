<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\SystemSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SystemSettingController extends Controller
{
    public function index(): JsonResponse
    {
        $settings = SystemSetting::all()->pluck('value', 'key');
        return response()->json($settings);
    }

    public function update(Request $request): JsonResponse
    {
        if (!$request->user()->hasPermission('settings.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $data = $request->validate([
            'settings' => 'required|array',
        ]);

        foreach ($data['settings'] as $key => $value) {
            SystemSetting::set($key, $value);
        }

        AuditLog::record('update_system_settings', 'SystemSetting', 'all', null, $data['settings']);

        return response()->json([
            'message' => 'Settings updated successfully',
            'settings' => SystemSetting::all()->pluck('value', 'key'),
        ]);
    }
}
