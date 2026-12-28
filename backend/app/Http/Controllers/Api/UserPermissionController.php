<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\UserPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserPermissionController extends Controller
{
    /**
     * Get all available permissions with localized metadata
     */
    public function availablePermissions(): JsonResponse
    {
        return response()->json(User::AVAILABLE_PERMISSIONS);
    }

    /**
     * List all users with their assigned permissions
     */
    public function index(Request $request): JsonResponse
    {
        $currentUser = $request->user();
        if (!$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $users = User::with(['role', 'company', 'employee', 'permissions'])
            ->orderBy('name')
            ->get()
            ->map(function ($u) {
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'avatar' => $u->avatar,
                    'role' => $u->role?->name,
                    'role_display' => $u->role?->display_name,
                    'company_id' => $u->company_id,
                    'company_name' => $u->company?->name,
                    'employee_designation' => $u->employee?->role_title,
                    'employee_phone' => $u->employee?->phone ?? $u->phone,
                    'is_active' => (bool)$u->is_active,
                    'is_super_admin' => $u->isSuperAdmin(),
                    'permissions' => $u->getAllPermissions(),
                    'has_custom_permissions' => (bool)$u->has_custom_permissions || $u->permissions->count() > 0,
                ];
            });

        return response()->json($users);
    }

    /**
     * Update permissions for a specific employee/user
     */
    public function update(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        // Enforce permission: only users with permissions.manage or super_admin can alter permissions
        if (!$currentUser->hasPermission('permissions.manage') && !$currentUser->isSuperAdmin()) {
            return response()->json([
                'message' => 'Unauthorized. You do not have permission to manage user access rights.',
            ], 403);
        }

        // Prevent modifying super_admin if not super_admin
        if ($user->isSuperAdmin() && !$currentUser->isSuperAdmin()) {
            return response()->json([
                'message' => 'Cannot alter permissions of Super Administrator.',
            ], 403);
        }

        $request->validate([
            'permissions' => 'present|array',
            'permissions.*' => 'string|in:' . implode(',', array_keys(User::AVAILABLE_PERMISSIONS)),
        ]);

        $newPermissions = array_unique($request->permissions);

        if (!$currentUser->isSuperAdmin() && in_array('permissions.manage', $newPermissions)) {
            return response()->json(['message' => 'Only Super Administrators can grant permissions.manage.'], 403);
        }

        // Delete old permissions
        UserPermission::where('user_id', $user->id)->delete();

        // Mark explicit custom permissions so empty array revokes all instead of falling back
        $user->update(['has_custom_permissions' => true]);

        // Insert selected permissions
        foreach ($newPermissions as $perm) {
            UserPermission::create([
                'user_id' => $user->id,
                'permission' => $perm,
            ]);
        }

        AuditLog::record(
            'update_permissions',
            'User',
            $user->id,
            null,
            [
                'updated_by' => $currentUser->email,
                'target_user' => $user->email,
                'permissions' => $newPermissions,
            ]
        );

        return response()->json([
            'message' => "Permissions successfully updated for {$user->name} ({$user->email}).",
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'permissions' => $user->fresh()->getAllPermissions(),
            ],
        ]);
    }
}
