<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Roles and user RBAC extensions
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique(); // super_admin, service_manager, inventory_manager, technician, viewer
            $table->string('display_name');
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('permissions', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('module');
            $table->string('display_name');
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('role_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->unique(['role_id', 'permission_id']);
        });

        // 2. Companies
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->text('address')->nullable();
            $table->string('contact_person')->nullable();
            $table->string('contact_phone')->nullable();
            $table->string('contact_email')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->index(['name', 'status']);
        });

        // Extend users table with role_id and company_id
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')->nullable()->after('password')->constrained('roles')->nullOnDelete();
            $table->foreignId('company_id')->nullable()->after('role_id')->constrained('companies')->nullOnDelete();
            $table->string('phone')->nullable()->after('company_id');
            $table->boolean('is_active')->default(true)->after('phone');
        });

        // 3. Locations
        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('name');
            $table->string('code');
            $table->text('address')->nullable();
            $table->text('description')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['company_id', 'code']);
            $table->index(['company_id', 'status']);
        });

        // 4. Employees
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('employee_id')->unique();
            $table->string('department')->nullable();
            $table->string('phone')->nullable();
            $table->string('role_title')->default('Technician');
            $table->boolean('active_status')->default(true);
            $table->timestamps();
            $table->index(['employee_id', 'active_status']);
        });

        // 5. Printer Categories
        Schema::create('printer_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
        });

        // 6. Printer Models
        Schema::create('printer_models', function (Blueprint $table) {
            $table->id();
            $table->string('brand');
            $table->string('model_name');
            $table->foreignId('printer_category_id')->constrained('printer_categories')->cascadeOnDelete();
            $table->text('specifications')->nullable();
            $table->text('notes')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->unique(['brand', 'model_name']);
            $table->index(['brand', 'printer_category_id']);
        });

        // 7. Printers
        Schema::create('printers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('location_id')->constrained('locations')->cascadeOnDelete();
            $table->foreignId('printer_model_id')->constrained('printer_models')->cascadeOnDelete();
            $table->string('serial_number');
            $table->string('hostname')->nullable();
            $table->string('ip_address')->nullable();
            $table->string('asset_id')->nullable();
            $table->date('installation_date')->nullable();
            $table->enum('status', ['active', 'maintenance', 'decommissioned'])->default('active');
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['serial_number']);
            $table->index(['company_id', 'location_id', 'status']);
            $table->index(['hostname', 'ip_address', 'asset_id']);
        });

        // 8. Parts Categories
        Schema::create('part_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
        });

        // 9. Parts Master
        Schema::create('parts', function (Blueprint $table) {
            $table->id();
            $table->string('part_name');
            $table->string('part_code')->unique();
            $table->foreignId('part_category_id')->constrained('part_categories')->cascadeOnDelete();
            $table->string('unit_of_measurement')->default('Piece');
            $table->string('brand')->nullable();
            $table->text('description')->nullable();
            $table->integer('reorder_level')->default(5);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->index(['part_name', 'status']);
            $table->index(['part_category_id']);
        });

        // 10. Compatibility: Printer Category -> Part
        Schema::create('printer_category_part_compatibilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('printer_category_id')->constrained('printer_categories')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['printer_category_id', 'part_id'], 'cat_part_unique');
        });

        // 11. Compatibility: Printer Model -> Part (overrides category level)
        Schema::create('printer_model_part_compatibilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('printer_model_id')->constrained('printer_models')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->boolean('is_allowed')->default(true); // true = approved, false = explicitly blocked
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['printer_model_id', 'part_id'], 'model_part_unique');
        });

        // 12. Service Work Catalog
        Schema::create('service_work_catalogs', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->string('category')->default('General');
            $table->integer('sort_order')->default(0);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
        });

        // 13. Stock Locations
        Schema::create('stock_locations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code')->unique();
            $table->enum('type', ['central_warehouse', 'technician_trunk', 'depot'])->default('central_warehouse');
            $table->foreignId('employee_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->timestamps();
            $table->index(['type', 'status']);
        });

        // 14. Inventory Balances (available = on_hand - reserved)
        Schema::create('inventory_balances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->integer('on_hand_quantity')->default(0);
            $table->integer('reserved_quantity')->default(0);
            $table->timestamps();
            $table->unique(['stock_location_id', 'part_id'], 'loc_part_unique');
            $table->index(['part_id']);
        });

        // 15. Service Reports
        Schema::create('service_reports', function (Blueprint $table) {
            $table->id();
            $table->string('report_number')->unique();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('location_id')->constrained('locations')->cascadeOnDelete();
            $table->date('service_date');
            $table->enum('status', [
                'draft',
                'submitted',
                'correction_required',
                'approved',
                'rejected',
                'cancelled'
            ])->default('draft');
            $table->text('overall_visit_note')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('rejected_at')->nullable();
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('rejection_reason')->nullable();
            $table->text('correction_notes')->nullable();
            $table->timestamps();
            $table->index(['company_id', 'location_id', 'status', 'service_date']);
        });

        // 16. Service Report Printers (Multi-printer support)
        Schema::create('service_report_printers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_report_id')->constrained('service_reports')->cascadeOnDelete();
            $table->foreignId('printer_id')->constrained('printers')->cascadeOnDelete();
            $table->string('serial_number_override')->nullable();
            $table->string('hostname_override')->nullable();
            $table->text('problem_complaint')->nullable();
            $table->text('work_performed_details')->nullable();
            $table->text('findings_test_results')->nullable();
            $table->text('recommendations')->nullable();
            $table->text('service_history_note'); // required note per printer
            $table->timestamps();
            $table->unique(['service_report_id', 'printer_id'], 'report_printer_unique');
        });

        // 17. Service Report Parts Used per Printer
        Schema::create('service_report_parts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_report_printer_id')->constrained('service_report_printers')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->foreignId('stock_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->integer('quantity');
            $table->enum('status', ['reserved', 'consumed', 'released'])->default('reserved');
            $table->timestamps();
            $table->index(['part_id', 'stock_location_id', 'status']);
        });

        // 18. Service Report Work Items Checklist per Printer
        Schema::create('service_report_work_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_report_printer_id')->constrained('service_report_printers')->cascadeOnDelete();
            $table->foreignId('service_work_catalog_id')->constrained('service_work_catalogs')->cascadeOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['service_report_printer_id', 'service_work_catalog_id'], 'printer_work_unique');
        });

        // 19. Inventory Reservations
        Schema::create('inventory_reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_report_id')->constrained('service_reports')->cascadeOnDelete();
            $table->foreignId('service_report_printer_id')->constrained('service_report_printers')->cascadeOnDelete();
            $table->foreignId('service_report_part_id')->constrained('service_report_parts')->cascadeOnDelete();
            $table->foreignId('stock_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->integer('quantity');
            $table->enum('status', ['active', 'released', 'consumed'])->default('active');
            $table->timestamps();
            $table->index(['stock_location_id', 'part_id', 'status']);
        });

        // 20. Inventory Transactions (permanent audit record)
        Schema::create('inventory_transactions', function (Blueprint $table) {
            $table->id();
            $table->enum('transaction_type', [
                'purchase_in',
                'service_consumed',
                'stock_transfer',
                'stock_return',
                'damaged_waste',
                'adjustment'
            ]);
            $table->foreignId('stock_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->integer('quantity'); // positive for additions, negative for consumptions
            $table->integer('on_hand_before');
            $table->integer('on_hand_after');
            $table->integer('reserved_before');
            $table->integer('reserved_after');
            $table->string('reference_type')->nullable(); // 'service_report', 'stock_transfer', 'manual'
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->string('idempotency_key')->nullable()->unique();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['stock_location_id', 'part_id', 'transaction_type']);
            $table->index(['reference_type', 'reference_id']);
        });

        // 21. Stock Transfers
        Schema::create('stock_transfers', function (Blueprint $table) {
            $table->id();
            $table->string('transfer_number')->unique();
            $table->foreignId('from_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->foreignId('to_location_id')->constrained('stock_locations')->cascadeOnDelete();
            $table->foreignId('part_id')->constrained('parts')->cascadeOnDelete();
            $table->integer('quantity');
            $table->enum('status', ['pending', 'completed', 'cancelled'])->default('pending');
            $table->foreignId('transferred_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('received_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // 22. Permanent Printer Service History
        Schema::create('printer_service_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('printer_id')->constrained('printers')->cascadeOnDelete();
            $table->foreignId('service_report_id')->constrained('service_reports')->cascadeOnDelete();
            $table->foreignId('service_report_printer_id')->constrained('service_report_printers')->cascadeOnDelete();
            $table->date('service_date');
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->text('service_history_note');
            $table->text('parts_used_summary')->nullable();
            $table->text('work_items_summary')->nullable();
            $table->timestamps();
            $table->index(['printer_id', 'service_date']);
        });

        // 23. Report Attachments
        Schema::create('report_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_report_id')->constrained('service_reports')->cascadeOnDelete();
            $table->string('file_name');
            $table->string('file_path');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // 24. Audit Logs
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action'); // create, update, delete, approve, reject, transfer
            $table->string('entity_type');
            $table->string('entity_id')->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->string('ip_address')->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamps();
            $table->index(['entity_type', 'entity_id']);
            $table->index(['user_id', 'created_at']);
        });

        // 25. System Settings
        Schema::create('system_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->string('description')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('system_settings');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('report_attachments');
        Schema::dropIfExists('printer_service_histories');
        Schema::dropIfExists('stock_transfers');
        Schema::dropIfExists('inventory_transactions');
        Schema::dropIfExists('inventory_reservations');
        Schema::dropIfExists('service_report_work_items');
        Schema::dropIfExists('service_report_parts');
        Schema::dropIfExists('service_report_printers');
        Schema::dropIfExists('service_reports');
        Schema::dropIfExists('inventory_balances');
        Schema::dropIfExists('stock_locations');
        Schema::dropIfExists('service_work_catalogs');
        Schema::dropIfExists('printer_model_part_compatibilities');
        Schema::dropIfExists('printer_category_part_compatibilities');
        Schema::dropIfExists('parts');
        Schema::dropIfExists('part_categories');
        Schema::dropIfExists('printers');
        Schema::dropIfExists('printer_models');
        Schema::dropIfExists('printer_categories');
        Schema::dropIfExists('employees');
        Schema::dropIfExists('locations');

        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropForeign(['company_id']);
            $table->dropColumn(['role_id', 'company_id', 'phone', 'is_active']);
        });

        Schema::dropIfExists('companies');
        Schema::dropIfExists('role_permissions');
        Schema::dropIfExists('permissions');
        Schema::dropIfExists('roles');
    }
};
