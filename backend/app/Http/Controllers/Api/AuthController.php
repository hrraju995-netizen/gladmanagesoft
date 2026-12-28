<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Employee;
use App\Models\Role;
use App\Models\StockLocation;
use App\Models\User;
use App\Models\UserPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private function formatUserData(User $user): array
    {
        $user->loadMissing(['role', 'company', 'employee']);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'avatar' => $user->avatar,
            'role' => $user->role?->name,
            'role_display' => $user->role?->display_name,
            'company_id' => $user->company_id,
            'company_name' => $user->company?->name,
            'employee_id' => $user->employee?->id,
            'is_super_admin' => $user->isSuperAdmin(),
            'permissions' => $user->getAllPermissions(),
            'can_approve' => $user->canApproveReports(),
            'can_submit' => $user->canSubmitReports(),
            'can_manage_inventory' => $user->hasPermission('inventory.transfer'),
        ];
    }

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::with(['role', 'company', 'employee'])->where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid email credentials.'],
            ]);
        }

        if (!$user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['This user account has been deactivated.'],
            ]);
        }

        // Create a new Sanctum token (preserving multi-device sessions for web + mobile)
        $token = $user->createToken('auth-token')->plainTextToken;

        AuditLog::record('login', 'User', $user->id, null, ['email' => $user->email]);

        return response()->json([
            'token' => $token,
            'user' => $this->formatUserData($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->formatUserData($request->user()),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'phone' => 'nullable|string|max:50',
            'avatar' => 'nullable|string',
            'avatar_file' => 'nullable|image|max:10240',
            'password' => 'nullable|string|min:6',
        ]);

        if ($request->filled('name')) {
            $user->name = $request->name;
        }

        if ($request->has('phone')) {
            $user->phone = $request->phone;
        }

        // Handle uploaded image file
        if ($request->hasFile('avatar_file')) {
            $file = $request->file('avatar_file');
            $filename = 'avatar_' . $user->id . '_' . time() . '.' . $file->getClientOriginalExtension();
            $path = $file->storeAs('avatars', $filename, 'public');
            $user->avatar = asset('storage/' . $path);
        } elseif ($request->has('avatar')) {
            $user->avatar = $request->avatar;
        }

        if ($request->filled('password')) {
            $user->password = Hash::make($request->password);
        }

        $user->save();

        // Sync with Employee record if linked
        if ($user->employee) {
            $user->employee->update([
                'name' => $user->name,
                'phone' => $user->phone,
            ]);
        }

        AuditLog::record('profile_update', 'User', $user->id, null, [
            'name' => $user->name,
            'has_avatar' => !empty($user->avatar),
        ]);

        return response()->json([
            'message' => 'Profile updated successfully',
            'user' => $this->formatUserData($user),
        ]);
    }

    /**
     * Admin create any user or technician
     */
    public function createUser(Request $request): JsonResponse
    {
        $currentUser = $request->user();

        if (!$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
            return response()->json(['message' => 'Unauthorized to create users.'], 403);
        }

        if (!$currentUser->isSuperAdmin() && $request->role_name === 'super_admin') {
            return response()->json(['message' => 'Only Super Administrators can create Super Admin accounts.'], 403);
        }

        if (!$currentUser->isSuperAdmin() && is_array($request->permissions) && in_array('permissions.manage', $request->permissions)) {
            return response()->json(['message' => 'Only Super Administrators can grant permissions.manage.'], 403);
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:6',
            'phone' => 'nullable|string|max:50',
            'role_name' => 'required|string|in:super_admin,service_manager,inventory_manager,technician,viewer',
            'role_title' => 'nullable|string|max:100',
            'department' => 'nullable|string|max:100',
            'company_id' => 'nullable|exists:companies,id',
            'avatar' => 'nullable|string',
            'avatar_file' => 'nullable|image|max:10240',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string|in:' . implode(',', array_keys(User::AVAILABLE_PERMISSIONS)),
        ]);

        return DB::transaction(function () use ($request) {
            $role = Role::firstOrCreate(
                ['name' => $request->role_name],
                ['display_name' => ucfirst(str_replace('_', ' ', $request->role_name))]
            );

            $avatarUrl = $request->avatar;
            if ($request->hasFile('avatar_file')) {
                $file = $request->file('avatar_file');
                $filename = 'avatar_' . time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();
                $path = $file->storeAs('avatars', $filename, 'public');
                $avatarUrl = asset('storage/' . $path);
            }

            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'role_id' => $role->id,
                'company_id' => $request->company_id,
                'phone' => $request->phone,
                'avatar' => $avatarUrl,
                'is_active' => true,
            ]);

            // Assign permissions
            if ($request->has('permissions') && is_array($request->permissions)) {
                $user->update(['has_custom_permissions' => true]);
                foreach (array_unique($request->permissions) as $perm) {
                    UserPermission::create([
                        'user_id' => $user->id,
                        'permission' => $perm,
                    ]);
                }
            }

            // Create Employee record
            $employeeId = 'EMP-' . strtoupper(substr(uniqid(), -5));
            $roleTitle = $request->role_title ?: ucfirst(str_replace('_', ' ', $request->role_name));
            $department = $request->department ?: ($request->role_name === 'technician' ? 'Field Technical Services' : 'Management & Staff');

            $employee = Employee::create([
                'name' => $request->name,
                'employee_id' => $employeeId,
                'company_id' => $request->company_id,
                'user_id' => $user->id,
                'department' => $department,
                'phone' => $request->phone,
                'role_title' => $roleTitle,
                'active_status' => true,
            ]);

            // If technician, create dedicated trunk kit
            if ($request->role_name === 'technician') {
                $cleanId = preg_replace('/[^A-Za-z0-9]/', '', $employeeId);
                StockLocation::firstOrCreate(
                    ['employee_id' => $employee->id],
                    [
                        'name' => "Trunk Stock — {$user->name}",
                        'code' => "TRK-" . strtoupper(substr($cleanId, -5)),
                        'type' => 'technician_trunk',
                        'status' => 'active',
                    ]
                );
            }

            AuditLog::record('user_create', 'User', $user->id, null, [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $request->role_name,
            ]);

            return response()->json([
                'message' => 'User created successfully',
                'user' => $this->formatUserData($user),
            ], 201);
        });
    }

    /**
     * Admin update user or technician
     */
    public function updateUser(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        if (!$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
            return response()->json(['message' => 'Unauthorized to update users.'], 403);
        }

        // Prevent non-super-admin from editing super admin or escalating role/permissions
        if ($user->isSuperAdmin() && !$currentUser->isSuperAdmin()) {
            return response()->json(['message' => 'Cannot modify Super Administrator account.'], 403);
        }

        if (!$currentUser->isSuperAdmin() && $request->role_name === 'super_admin') {
            return response()->json(['message' => 'Only Super Administrators can assign the super_admin role.'], 403);
        }

        if (!$currentUser->isSuperAdmin() && is_array($request->permissions) && in_array('permissions.manage', $request->permissions)) {
            return response()->json(['message' => 'Only Super Administrators can grant permissions.manage.'], 403);
        }

        $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|email|unique:users,email,' . $user->id,
            'phone' => 'nullable|string|max:50',
            'role_name' => 'nullable|string|in:super_admin,service_manager,inventory_manager,technician,viewer',
            'role_title' => 'nullable|string|max:100',
            'company_id' => 'nullable|exists:companies,id',
            'avatar' => 'nullable|string',
            'avatar_file' => 'nullable|image|max:10240',
            'is_active' => 'nullable|boolean',
            'password' => 'nullable|string|min:6',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string|in:' . implode(',', array_keys(User::AVAILABLE_PERMISSIONS)),
        ]);

        return DB::transaction(function () use ($request, $user) {
            if ($request->filled('name')) {
                $user->name = $request->name;
            }

            if ($request->filled('email')) {
                $user->email = $request->email;
            }

            if ($request->has('phone')) {
                $user->phone = $request->phone;
            }

            if ($request->has('company_id')) {
                $user->company_id = $request->company_id;
            }

            if ($request->has('is_active')) {
                $user->is_active = (bool)$request->is_active;
            }

            if ($request->filled('role_name')) {
                $role = Role::firstOrCreate(
                    ['name' => $request->role_name],
                    ['display_name' => ucfirst(str_replace('_', ' ', $request->role_name))]
                );
                $user->role_id = $role->id;
            }

            if ($request->hasFile('avatar_file')) {
                $file = $request->file('avatar_file');
                $filename = 'avatar_' . $user->id . '_' . time() . '.' . $file->getClientOriginalExtension();
                $path = $file->storeAs('avatars', $filename, 'public');
                $user->avatar = asset('storage/' . $path);
            } elseif ($request->has('avatar')) {
                $user->avatar = $request->avatar;
            }

            if ($request->filled('password')) {
                $user->password = Hash::make($request->password);
            }

            $user->save();

            // Update associated employee
            if ($user->employee) {
                $employeeData = [
                    'name' => $user->name,
                    'phone' => $user->phone,
                    'company_id' => $user->company_id,
                    'active_status' => $user->is_active,
                ];
                if ($request->filled('role_title')) {
                    $employeeData['role_title'] = $request->role_title;
                }
                $user->employee->update($employeeData);
            }

            // Update permissions if provided
            if ($request->has('permissions') && is_array($request->permissions)) {
                $user->has_custom_permissions = true;
                $user->save();
                UserPermission::where('user_id', $user->id)->delete();
                foreach (array_unique($request->permissions) as $perm) {
                    UserPermission::create([
                        'user_id' => $user->id,
                        'permission' => $perm,
                    ]);
                }
            }

            AuditLog::record('user_update', 'User', $user->id, null, [
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role?->name,
            ]);

            return response()->json([
                'message' => 'User updated successfully',
                'user' => $this->formatUserData($user),
            ]);
        });
    }

    /**
     * Admin delete user or technician
     */
    public function deleteUser(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        if (!$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
            return response()->json(['message' => 'Unauthorized to delete users.'], 403);
        }

        // Prevent self-deletion
        if ($user->id === $currentUser->id) {
            return response()->json(['message' => 'You cannot delete your own logged-in account.'], 422);
        }

        // Protect primary admin from deletion
        if ($user->email === 'admin@glade.com') {
            return response()->json(['message' => 'The system Super Administrator account cannot be deleted.'], 422);
        }

        return DB::transaction(function () use ($user) {
            $userName = $user->name;
            $userEmail = $user->email;
            $userId = $user->id;

            // Delete user tokens and permissions
            $user->tokens()->delete();
            UserPermission::where('user_id', $userId)->delete();

            // Check employee relationship
            if ($user->employee) {
                $emp = $user->employee;

                // Deactivate or detach any trunk stock locations for this employee
                StockLocation::where('employee_id', $emp->id)->update([
                    'employee_id' => null,
                    'status' => 'inactive',
                ]);

                $hasReports = DB::table('service_reports')->where('employee_id', $emp->id)->exists();
                if ($hasReports) {
                    // Detach from user and deactivate so historical service reports remain intact
                    $emp->update([
                        'user_id' => null,
                        'active_status' => false,
                    ]);
                } else {
                    $emp->delete();
                }
            }

            $user->delete();

            AuditLog::record('user_delete', 'User', $userId, null, [
                'name' => $userName,
                'email' => $userEmail,
            ]);

            return response()->json([
                'message' => "User \"{$userName}\" has been deleted successfully.",
            ]);
        });
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Logged out successfully']);
    }

    public function users(): JsonResponse
    {
        $users = User::with(['role', 'company', 'employee'])->orderBy('name')->get();
        return response()->json($users);
    }
}
