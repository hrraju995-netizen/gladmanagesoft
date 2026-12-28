<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Models\UserPermission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserPermissionTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $technician;

    protected function setUp(): void
    {
        parent::setUp();

        $adminRole = Role::firstOrCreate(['name' => 'super_admin'], ['display_name' => 'Super Admin']);
        $techRole = Role::firstOrCreate(['name' => 'technician'], ['display_name' => 'Technician']);

        $this->admin = User::firstOrCreate(
            ['email' => 'admin_perm_test@glade.com'],
            ['name' => 'Admin Perm', 'password' => bcrypt('password'), 'role_id' => $adminRole->id, 'is_active' => true]
        );

        $this->technician = User::firstOrCreate(
            ['email' => 'tech_perm_test@glade.com'],
            ['name' => 'Tech Perm', 'password' => bcrypt('password'), 'role_id' => $techRole->id, 'is_active' => true]
        );
    }

    public function test_admin_can_fetch_available_permissions(): void
    {
        $response = $this->actingAs($this->admin)->getJson('/api/permissions/available');
        $response->assertStatus(200);
        $response->assertJsonStructure([
            'service_reports.view',
            'service_reports.create',
            'service_reports.approve',
            'printers.view',
            'inventory.view',
        ]);
    }

    public function test_admin_can_list_users_with_permissions(): void
    {
        $response = $this->actingAs($this->admin)->getJson('/api/users-permissions');
        $response->assertStatus(200);
        $this->assertNotEmpty($response->json());
    }

    public function test_admin_can_grant_and_update_employee_permissions(): void
    {
        // Custom permissions: grant technician report approval and inventory transfer
        $customPerms = [
            'service_reports.view',
            'service_reports.approve',
            'inventory.transfer',
        ];

        $response = $this->actingAs($this->admin)->putJson("/api/users/{$this->technician->id}/permissions", [
            'permissions' => $customPerms,
        ]);

        $response->assertStatus(200);
        $this->assertTrue($this->technician->fresh()->hasPermission('service_reports.approve'));
        $this->assertTrue($this->technician->fresh()->hasPermission('inventory.transfer'));
        $this->assertFalse($this->technician->fresh()->hasPermission('service_reports.create'));
    }

    public function test_unauthorized_user_cannot_update_permissions(): void
    {
        $response = $this->actingAs($this->technician)->putJson("/api/users/{$this->technician->id}/permissions", [
            'permissions' => ['service_reports.view'],
        ]);

        $response->assertStatus(403);
    }

    public function test_viewer_cannot_mutate_master_data_or_inventory(): void
    {
        $viewerRole = Role::firstOrCreate(['name' => 'viewer'], ['display_name' => 'Viewer']);
        $viewer = User::firstOrCreate(
            ['email' => 'viewer_perm_test@glade.com'],
            ['name' => 'Viewer Perm', 'password' => bcrypt('password'), 'role_id' => $viewerRole->id, 'is_active' => true]
        );

        $this->actingAs($viewer)->postJson('/api/companies', ['name' => 'Evil', 'code' => 'EVIL', 'status' => 'active'])->assertStatus(403);
        $this->actingAs($viewer)->postJson('/api/inventory/adjust', ['stock_location_id' => 1, 'part_id' => 1, 'new_on_hand' => 999, 'reason' => 'adjustment'])->assertStatus(403);
        $this->actingAs($viewer)->putJson('/api/settings', ['settings' => ['require_service_history_note' => false]])->assertStatus(403);
        $this->actingAs($viewer)->getJson('/api/users-permissions')->assertStatus(403);
    }

    public function test_revoking_all_permissions_does_not_fall_back_to_role_defaults(): void
    {
        $response = $this->actingAs($this->admin)->putJson("/api/users/{$this->technician->id}/permissions", [
            'permissions' => [],
        ]);
        $response->assertStatus(200);
        $fresh = $this->technician->fresh();
        $this->assertTrue((bool)$fresh->has_custom_permissions);
        $this->assertFalse($fresh->hasPermission('service_reports.create'));
    }
}
