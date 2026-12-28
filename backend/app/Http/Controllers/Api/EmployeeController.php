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

class EmployeeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Employee::with(['company', 'user'])->orderBy('name');

        if ($request->filled('active_only') && filter_var($request->active_only, FILTER_VALIDATE_BOOLEAN)) {
            $query->where('active_status', true);
        }

        if ($request->filled('search')) {
            $s = $request->search;
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($q) use ($s, $like) {
                $q->where('name', $like, "%{$s}%")
                  ->orWhere('employee_id', $like, "%{$s}%")
                  ->orWhere('department', $like, "%{$s}%")
                  ->orWhere('phone', $like, "%{$s}%");
            });
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $currentUser = $request->user();
        if (!$currentUser->hasPermission('personnel.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        // If email and password provided, create user account along with employee profile
        if ($request->filled('email') && $request->filled('password')) {
            if (!$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
                return response()->json(['message' => 'Unauthorized to create user login accounts.'], 403);
            }

            if (!$currentUser->isSuperAdmin() && $request->role_name === 'super_admin') {
                return response()->json(['message' => 'Only Super Administrators can assign the super_admin role.'], 403);
            }

            if (!$currentUser->isSuperAdmin() && is_array($request->permissions) && in_array('permissions.manage', $request->permissions)) {
                return response()->json(['message' => 'Only Super Administrators can grant permissions.manage.'], 403);
            }

            $request->validate([
                'name' => 'required|string|max:255',
                'email' => 'required|email|unique:users,email',
                'password' => 'required|string|min:6',
                'employee_id' => 'nullable|string|max:50|unique:employees,employee_id',
                'company_id' => 'nullable|exists:companies,id',
                'department' => 'nullable|string|max:255',
                'phone' => 'nullable|string|max:50',
                'avatar' => 'nullable|string',
                'role_title' => 'nullable|string|max:100',
                'role_name' => 'nullable|string|in:technician,service_manager,inventory_manager,viewer',
                'permissions' => 'nullable|array',
                'permissions.*' => 'string|in:' . implode(',', array_keys(User::AVAILABLE_PERMISSIONS)),
            ]);

            return DB::transaction(function () use ($request) {
                $roleName = $request->role_name ?? 'technician';
                $role = Role::firstOrCreate(['name' => $roleName], ['display_name' => ucfirst(str_replace('_', ' ', $roleName))]);

                $user = User::create([
                    'name' => $request->name,
                    'email' => $request->email,
                    'password' => Hash::make($request->password),
                    'role_id' => $role->id,
                    'company_id' => $request->company_id,
                    'phone' => $request->phone,
                    'avatar' => $request->avatar,
                    'is_active' => true,
                ]);

                // Assign initial permissions if given
                if ($request->has('permissions') && is_array($request->permissions)) {
                    $user->update(['has_custom_permissions' => true]);
                    foreach (array_unique($request->permissions) as $perm) {
                        UserPermission::create([
                            'user_id' => $user->id,
                            'permission' => $perm,
                        ]);
                    }
                }

                $employeeId = $request->filled('employee_id') 
                    ? $request->employee_id 
                    : 'EMP-' . strtoupper(substr(uniqid(), -5));

                $employee = Employee::create([
                    'name' => $request->name,
                    'employee_id' => $employeeId,
                    'company_id' => $request->company_id,
                    'user_id' => $user->id,
                    'department' => $request->department ?? 'Technical Service Department',
                    'phone' => $request->phone,
                    'role_title' => $request->role_title ?? 'Service Technician',
                    'active_status' => true,
                ]);

                // Create dedicated technician trunk stock location for inventory handling
                if ($roleName === 'technician') {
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

                AuditLog::record('create_technician_account', 'User', $user->id, null, [
                    'employee_id' => $employee->id,
                    'email' => $user->email,
                    'role' => $roleName,
                ]);

                return response()->json($employee->load(['company', 'user']), 201);
            });
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'employee_id' => 'required|string|max:50|unique:employees,employee_id',
            'company_id' => 'nullable|exists:companies,id',
            'user_id' => 'nullable|exists:users,id',
            'department' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'role_title' => 'required|string|max:100',
            'active_status' => 'required|boolean',
        ]);

        $employee = Employee::create($data);
        AuditLog::record('create_employee', 'Employee', $employee->id, null, $employee->toArray());

        return response()->json($employee->load(['company', 'user']), 201);
    }

    public function show(Employee $employee): JsonResponse
    {
        return response()->json($employee->load(['company', 'user', 'stockLocations.balances.part']));
    }

    public function update(Request $request, Employee $employee): JsonResponse
    {
        $currentUser = $request->user();
        if (!$currentUser->hasPermission('personnel.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        if ($request->filled('password') && !$currentUser->isSuperAdmin() && !$currentUser->hasPermission('permissions.manage')) {
            return response()->json(['message' => 'Unauthorized to reset user passwords.'], 403);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'employee_id' => "sometimes|required|string|max:50|unique:employees,employee_id,{$employee->id}",
            'company_id' => 'nullable|exists:companies,id',
            'user_id' => 'nullable|exists:users,id',
            'department' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'role_title' => 'sometimes|required|string|max:100',
            'active_status' => 'sometimes|required|boolean',
        ]);

        $old = $employee->toArray();
        $employee->update($data);

        // If employee has linked user and user fields were changed
        if ($employee->user) {
            $userUpdates = [];
            if (isset($data['name'])) $userUpdates['name'] = $data['name'];
            if (isset($data['phone'])) $userUpdates['phone'] = $data['phone'];
            if (isset($data['company_id'])) $userUpdates['company_id'] = $data['company_id'];
            if (isset($data['active_status'])) $userUpdates['is_active'] = $data['active_status'];
            if ($request->filled('password')) {
                $userUpdates['password'] = \Illuminate\Support\Facades\Hash::make($request->password);
            }
            if (!empty($userUpdates)) {
                $employee->user->update($userUpdates);
            }
        }

        AuditLog::record('update_employee', 'Employee', $employee->id, $old, $employee->toArray());

        return response()->json($employee->load(['company', 'user']));
    }

    public function destroy(Request $request, Employee $employee): JsonResponse
    {
        if (!$request->user()->hasPermission('personnel.manage')) {
            return response()->json(['message' => 'Unauthorized.'], 403);
        }

        $hasReports = $employee->serviceReports()->exists();

        if ($hasReports && !$request->boolean('force')) {
            return response()->json([
                'message' => 'Employee has linked service history reports. Pass force=true to delete.',
                'has_relations' => true,
            ], 422);
        }

        $old = $employee->toArray();
        $employee->delete();
        AuditLog::record('delete_employee', 'Employee', $employee->id, $old, null);

        return response()->json(['message' => 'Employee deleted successfully']);
    }
}
