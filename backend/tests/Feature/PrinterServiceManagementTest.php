<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Employee;
use App\Models\InventoryBalance;
use App\Models\Location;
use App\Models\Part;
use App\Models\PartCategory;
use App\Models\Printer;
use App\Models\PrinterCategory;
use App\Models\PrinterCategoryPartCompatibility;
use App\Models\PrinterModel;
use App\Models\PrinterModelPartCompatibility;
use App\Models\PrinterServiceHistory;
use App\Models\Role;
use App\Models\ServiceReport;
use App\Models\ServiceWorkCatalog;
use App\Models\StockLocation;
use App\Models\User;
use App\Services\CompatibilityService;
use App\Services\InventoryService;
use App\Services\ServiceReportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class PrinterServiceManagementTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $manager;
    protected User $technicianUser;
    protected Company $company;
    protected Location $location;
    protected Employee $employee;
    protected PrinterModel $printerModel;
    protected Printer $printer1;
    protected Printer $printer2;
    protected Part $part1;
    protected Part $partBlocked;
    protected StockLocation $warehouse;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Setup Roles
        $adminRole = Role::firstOrCreate(['name' => 'super_admin'], ['display_name' => 'Super Admin']);
        $mgrRole = Role::firstOrCreate(['name' => 'service_manager'], ['display_name' => 'Service Manager']);
        $techRole = Role::firstOrCreate(['name' => 'technician'], ['display_name' => 'Technician']);

        $this->admin = User::firstOrCreate(
            ['email' => 'admin_test@glade.com'],
            ['name' => 'Admin Test', 'password' => bcrypt('password'), 'role_id' => $adminRole->id, 'is_active' => true]
        );

        $this->manager = User::firstOrCreate(
            ['email' => 'manager_test@glade.com'],
            ['name' => 'Manager Test', 'password' => bcrypt('password'), 'role_id' => $mgrRole->id, 'is_active' => true]
        );

        $this->technicianUser = User::firstOrCreate(
            ['email' => 'tech_test@glade.com'],
            ['name' => 'Tech Test', 'password' => bcrypt('password'), 'role_id' => $techRole->id, 'is_active' => true]
        );

        // 2. Company & Location
        $this->company = Company::firstOrCreate(
            ['code' => 'TEST-CO'],
            ['name' => 'Test Corporation Ltd', 'status' => 'active']
        );

        $this->location = Location::firstOrCreate(
            ['company_id' => $this->company->id, 'code' => 'TEST-LOC-1'],
            ['name' => 'Test Main Headquarters', 'status' => 'active']
        );

        // 3. Employee
        $this->employee = Employee::firstOrCreate(
            ['employee_id' => 'TEST-EMP-01'],
            ['name' => 'Test Lead Technician', 'role_title' => 'Technician', 'user_id' => $this->technicianUser->id, 'active_status' => true]
        );

        // 4. Printer Models & Printers
        $category = PrinterCategory::firstOrCreate(
            ['code' => 'TEST-LASER'],
            ['name' => 'Test Laser Category', 'status' => 'active']
        );

        $this->printerModel = PrinterModel::firstOrCreate(
            ['brand' => 'TestBrand', 'model_name' => 'LaserPro 5000'],
            ['printer_category_id' => $category->id, 'status' => 'active']
        );

        $this->printer1 = Printer::firstOrCreate(
            ['serial_number' => 'TEST-SN-001'],
            [
                'name' => 'Floor 1 Finance Printer',
                'company_id' => $this->company->id,
                'location_id' => $this->location->id,
                'printer_model_id' => $this->printerModel->id,
                'hostname' => 'test-fl1-prn',
                'ip_address' => '10.0.0.101',
                'status' => 'active',
            ]
        );

        $this->printer2 = Printer::firstOrCreate(
            ['serial_number' => 'TEST-SN-002'],
            [
                'name' => 'Floor 2 HR Printer',
                'company_id' => $this->company->id,
                'location_id' => $this->location->id,
                'printer_model_id' => $this->printerModel->id,
                'hostname' => 'test-fl2-prn',
                'ip_address' => '10.0.0.102',
                'status' => 'active',
            ]
        );

        // 5. Parts & Stock
        $partCat = PartCategory::firstOrCreate(
            ['code' => 'TEST-TONER'],
            ['name' => 'Test Toner Category', 'status' => 'active']
        );

        $this->part1 = Part::firstOrCreate(
            ['part_code' => 'TEST-PRT-01'],
            ['part_name' => 'LaserPro Black Toner 5000', 'part_category_id' => $partCat->id, 'unit_of_measurement' => 'Piece', 'reorder_level' => 3, 'status' => 'active']
        );

        $this->partBlocked = Part::firstOrCreate(
            ['part_code' => 'TEST-PRT-BLOCKED'],
            ['part_name' => 'Incompatible Color Toner', 'part_category_id' => $partCat->id, 'unit_of_measurement' => 'Piece', 'reorder_level' => 3, 'status' => 'active']
        );

        // Compatibility rules: part1 allowed, partBlocked explicitly disallowed on model
        PrinterModelPartCompatibility::updateOrCreate(
            ['printer_model_id' => $this->printerModel->id, 'part_id' => $this->part1->id],
            ['is_allowed' => true]
        );

        PrinterModelPartCompatibility::updateOrCreate(
            ['printer_model_id' => $this->printerModel->id, 'part_id' => $this->partBlocked->id],
            ['is_allowed' => false, 'notes' => 'Blocked on this model']
        );

        // 6. Stock Location & Balances
        $this->warehouse = StockLocation::firstOrCreate(
            ['code' => 'TEST-WH-01'],
            ['name' => 'Test Central Depot', 'type' => 'central_warehouse', 'status' => 'active']
        );

        InventoryBalance::updateOrCreate(
            ['stock_location_id' => $this->warehouse->id, 'part_id' => $this->part1->id],
            ['on_hand_quantity' => 20, 'reserved_quantity' => 0]
        );

        // 7. Work Catalog Item
        ServiceWorkCatalog::firstOrCreate(
            ['code' => 'TEST-SW-01'],
            ['name' => 'Roller Inspection', 'category' => 'Mechanical', 'sort_order' => 1, 'status' => 'active']
        );
    }

    /**
     * Test 1: Location filtering by Company.
     */
    public function test_company_and_location_filtering(): void
    {
        $otherCompany = Company::firstOrCreate(['code' => 'OTH'], ['name' => 'Other Corp', 'status' => 'active']);
        $otherLocation = Location::firstOrCreate(['code' => 'OTH-01'], ['name' => 'Other Branch', 'company_id' => $otherCompany->id, 'status' => 'active']);

        $response = $this->actingAs($this->admin)->getJson("/api/locations?company_id={$this->company->id}");
        $response->assertStatus(200);

        $ids = collect($response->json())->pluck('id')->toArray();
        $this->assertContains($this->location->id, $ids);
        $this->assertNotContains($otherLocation->id, $ids);
    }

    /**
     * Test 2: Multi-printer selection and duplicate prevention.
     */
    public function test_multi_printer_selection_and_duplicate_prevention(): void
    {
        $reportService = app(ServiceReportService::class);

        $payloadWithDuplicate = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                ['printer_id' => $this->printer1->id, 'service_history_note' => 'First inspection.'],
                ['printer_id' => $this->printer1->id, 'service_history_note' => 'Duplicate attempt.'], // Duplicate!
            ],
        ];

        $this->expectException(ValidationException::class);
        $reportService->submitServiceReport($payloadWithDuplicate, $this->admin);
    }

    /**
     * Test 3: Model compatibility overrides category rule and rejects incompatible parts.
     */
    public function test_printer_model_compatibility_and_override_enforcement(): void
    {
        $compatService = app(CompatibilityService::class);
        $this->assertTrue($compatService->isPartCompatibleWithModel($this->part1->id, $this->printerModel->id));
        $this->assertFalse($compatService->isPartCompatibleWithModel($this->partBlocked->id, $this->printerModel->id));

        $reportService = app(ServiceReportService::class);

        // Attempting to submit report with blocked part must throw validation error
        $payloadIncompatible = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Inspection.',
                    'parts' => [
                        ['part_id' => $this->partBlocked->id, 'quantity' => 1, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
            ],
        ];

        $this->expectException(ValidationException::class);
        $reportService->submitServiceReport($payloadIncompatible, $this->admin);
    }

    /**
     * Test 4: Insufficient stock validation throws validation exception.
     */
    public function test_parts_quantity_validation_and_insufficient_stock_rejection(): void
    {
        $reportService = app(ServiceReportService::class);

        // On-hand is 20, requesting 50 must fail
        $payloadExcess = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Heavy overhaul.',
                    'parts' => [
                        ['part_id' => $this->part1->id, 'quantity' => 50, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
            ],
        ];

        $this->expectException(ValidationException::class);
        $reportService->submitServiceReport($payloadExcess, $this->admin);
    }

    /**
     * Test 5: Successful submission reserves stock while keeping on-hand unchanged.
     */
    public function test_successful_report_submission_and_stock_reservation(): void
    {
        $reportService = app(ServiceReportService::class);

        // Reset balance
        $balance = InventoryBalance::where('stock_location_id', $this->warehouse->id)
            ->where('part_id', $this->part1->id)
            ->first();
        $balance->update(['on_hand_quantity' => 20, 'reserved_quantity' => 0]);

        $payload = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'overall_visit_note' => 'Quarterly multi-floor printer maintenance.',
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Replaced primary toner cartridge.',
                    'parts' => [
                        ['part_id' => $this->part1->id, 'quantity' => 2, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
                [
                    'printer_id' => $this->printer2->id,
                    'service_history_note' => 'Cleaned feed roller assembly.',
                    'parts' => [], // No parts used
                ],
            ],
        ];

        $report = $reportService->submitServiceReport($payload, $this->admin);

        $this->assertEquals('submitted', $report->status);
        $this->assertNotNull($report->report_number);

        // Verify inventory state: on_hand unchanged (20), reserved increased (2)
        $balance->refresh();
        $this->assertEquals(20, $balance->on_hand_quantity);
        $this->assertEquals(2, $balance->reserved_quantity);
        $this->assertEquals(18, $balance->available_quantity);
    }

    /**
     * Test 6: Report approval consumes reserved stock and records printer service history.
     */
    public function test_report_approval_and_permanent_stock_deduction(): void
    {
        $reportService = app(ServiceReportService::class);

        $balance = InventoryBalance::where('stock_location_id', $this->warehouse->id)
            ->where('part_id', $this->part1->id)
            ->first();
        $balance->update(['on_hand_quantity' => 20, 'reserved_quantity' => 0]);

        $payload = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Installed new toner.',
                    'parts' => [
                        ['part_id' => $this->part1->id, 'quantity' => 3, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
            ],
        ];

        $report = $reportService->submitServiceReport($payload, $this->admin);

        // Approve by Service Manager
        $approvedReport = $reportService->approveReport($report, $this->manager);

        $this->assertEquals('approved', $approvedReport->status);
        $this->assertEquals($this->manager->id, $approvedReport->approved_by);

        // Verify balance: on_hand decremented (20 - 3 = 17), reserved released (0)
        $balance->refresh();
        $this->assertEquals(17, $balance->on_hand_quantity);
        $this->assertEquals(0, $balance->reserved_quantity);
        $this->assertEquals(17, $balance->available_quantity);

        // Verify printer service history created
        $history = PrinterServiceHistory::where('printer_id', $this->printer1->id)
            ->where('service_report_id', $report->id)
            ->first();

        $this->assertNotNull($history);
        $this->assertEquals('Installed new toner.', $history->service_history_note);
    }

    /**
     * Test 7: Non-self approval rule: a user cannot approve their own report.
     */
    public function test_non_self_approval_rule_enforcement(): void
    {
        $reportService = app(ServiceReportService::class);

        $balance = InventoryBalance::where('stock_location_id', $this->warehouse->id)
            ->where('part_id', $this->part1->id)
            ->first();
        $balance->update(['on_hand_quantity' => 20, 'reserved_quantity' => 0]);

        $payload = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Technician entry.',
                ],
            ],
        ];

        // Manager submits report
        $report = $reportService->submitServiceReport($payload, $this->manager);

        // Manager tries to approve their own report: must fail!
        $this->expectException(ValidationException::class);
        $reportService->approveReport($report, $this->manager);
    }

    /**
     * Test 8: Report rejection releases stock reservations without modifying on-hand.
     */
    public function test_report_rejection_and_reservation_release(): void
    {
        $reportService = app(ServiceReportService::class);

        $balance = InventoryBalance::where('stock_location_id', $this->warehouse->id)
            ->where('part_id', $this->part1->id)
            ->first();
        $balance->update(['on_hand_quantity' => 20, 'reserved_quantity' => 0]);

        $payload = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Replaced roller kit.',
                    'parts' => [
                        ['part_id' => $this->part1->id, 'quantity' => 4, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
            ],
        ];

        $report = $reportService->submitServiceReport($payload, $this->admin);

        $balance->refresh();
        $this->assertEquals(4, $balance->reserved_quantity);

        // Reject report
        $rejectedReport = $reportService->rejectReport($report, $this->manager, 'Defective part claimed, please return to vendor.');

        $this->assertEquals('rejected', $rejectedReport->status);
        $this->assertEquals('Defective part claimed, please return to vendor.', $rejectedReport->rejection_reason);

        // Reserved must return to 0, on-hand remains 20
        $balance->refresh();
        $this->assertEquals(20, $balance->on_hand_quantity);
        $this->assertEquals(0, $balance->reserved_quantity);
    }

    /**
     * Test 9: Report CSV and Excel export endpoints return valid streaming responses.
     */
    public function test_report_csv_and_excel_export_endpoints(): void
    {
        // Unauthenticated requests must be rejected
        $this->getJson('/api/service-reports/export/csv')->assertStatus(401);
        $this->getJson('/api/service-reports/export/excel')->assertStatus(401);

        $csvResponse = $this->actingAs($this->admin)->get('/api/service-reports/export/csv');
        $csvResponse->assertStatus(200);
        $csvResponse->assertHeader('Content-Type', 'text/csv; charset=UTF-8');

        $excelResponse = $this->actingAs($this->admin)->get('/api/service-reports/export/excel');
        $excelResponse->assertStatus(200);
        $excelResponse->assertHeader('Content-Type', 'application/vnd.ms-excel; charset=UTF-8');
    }

    /**
     * Test 10: Compatibility service returns empty list when all rules block parts.
     */
    public function test_compatibility_service_all_blocked_returns_empty(): void
    {
        $cat = PrinterCategory::firstOrCreate(['code' => 'TEST-BLK'], ['name' => 'Blocked Cat', 'status' => 'active']);
        $model = PrinterModel::firstOrCreate(['brand' => 'BlkBrand', 'model_name' => 'BlkModel'], ['printer_category_id' => $cat->id, 'status' => 'active']);
        PrinterModelPartCompatibility::updateOrCreate(
            ['printer_model_id' => $model->id, 'part_id' => $this->partBlocked->id],
            ['is_allowed' => false, 'notes' => 'Only block rule']
        );

        $compatService = app(CompatibilityService::class);
        $parts = $compatService->getCompatiblePartsForModel($model->id);
        $this->assertCount(0, $parts);
    }

    /**
     * Test 11: Draft and correction_required reports can be updated and resubmitted.
     */
    public function test_report_correction_and_resubmit_workflow(): void
    {
        $reportService = app(ServiceReportService::class);

        $balance = InventoryBalance::where('stock_location_id', $this->warehouse->id)
            ->where('part_id', $this->part1->id)
            ->first();
        $balance->update(['on_hand_quantity' => 20, 'reserved_quantity' => 0]);

        $payload = [
            'company_id' => $this->company->id,
            'employee_id' => $this->employee->id,
            'location_id' => $this->location->id,
            'service_date' => date('Y-m-d'),
            'start_time' => '10:30',
            'printers' => [
                [
                    'printer_id' => $this->printer1->id,
                    'service_history_note' => 'Initial note.',
                    'parts' => [
                        ['part_id' => $this->part1->id, 'quantity' => 2, 'stock_location_id' => $this->warehouse->id],
                    ],
                ],
            ],
        ];

        $report = $reportService->submitServiceReport($payload, $this->admin);
        $reportService->requestCorrection($report, $this->manager, 'Please adjust quantity to 1.');
        $report->refresh();
        $this->assertEquals('correction_required', $report->status);

        $payload['printers'][0]['parts'][0]['quantity'] = 1;
        $payload['printers'][0]['service_history_note'] = 'Corrected note.';
        $updated = $reportService->updateReport($report, $payload, $this->admin);

        $this->assertEquals('submitted', $updated->status);
        $this->assertNull($updated->correction_notes);
        $balance->refresh();
        $this->assertEquals(1, $balance->reserved_quantity);
    }

    /**
     * Test 12: Audit logs endpoint requires settings.manage permission.
     */
    public function test_audit_logs_requires_admin_permission(): void
    {
        $this->actingAs($this->technicianUser)->getJson('/api/audit-logs')->assertStatus(403);
        $this->actingAs($this->admin)->getJson('/api/audit-logs')->assertStatus(200);
    }
}
