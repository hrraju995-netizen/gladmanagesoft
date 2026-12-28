<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\Company;
use App\Models\Employee;
use App\Models\InventoryBalance;
use App\Models\Location;
use App\Models\Part;
use App\Models\PartCategory;
use App\Models\Permission;
use App\Models\Printer;
use App\Models\PrinterCategory;
use App\Models\PrinterCategoryPartCompatibility;
use App\Models\PrinterModel;
use App\Models\PrinterModelPartCompatibility;
use App\Models\PrinterServiceHistory;
use App\Models\Role;
use App\Models\ServiceReport;
use App\Models\ServiceReportPart;
use App\Models\ServiceReportPrinter;
use App\Models\ServiceReportWorkItem;
use App\Models\ServiceWorkCatalog;
use App\Models\StockLocation;
use App\Models\StockTransfer;
use App\Models\InventoryReservation;
use App\Models\InventoryTransaction;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Roles & Permissions
        $roles = [
            'super_admin' => 'Super Administrator',
            'service_manager' => 'Service Manager',
            'inventory_manager' => 'Inventory Manager',
            'technician' => 'Service Technician',
            'viewer' => 'Client / Viewer',
        ];

        $roleModels = [];
        foreach ($roles as $name => $displayName) {
            $roleModels[$name] = Role::firstOrCreate(
                ['name' => $name],
                ['display_name' => $displayName, 'description' => "Role: {$displayName}"]
            );
        }

        // 2. System Settings
        SystemSetting::set('technician_self_service_enabled', 'true', 'Allow technicians to submit service reports');
        SystemSetting::set('require_service_history_note', 'true', 'Require printer-specific history note before submission');
        SystemSetting::set('allow_manual_serial_override', 'true', 'Allow manual serial/hostname input when master is missing');

        // 3. Companies
        $cApex = Company::firstOrCreate(
            ['code' => 'APX'],
            [
                'name' => 'Apex Financial Group',
                'address' => 'Apex Tower, 14 Motijheel C/A, Dhaka-1000',
                'contact_person' => 'Tariqul Alam',
                'contact_phone' => '+880 1711-223344',
                'contact_email' => 'facilities@apexfinancial.com.bd',
                'status' => 'active',
            ]
        );

        $cDph = Company::firstOrCreate(
            ['code' => 'DPH'],
            [
                'name' => 'Dhaka Premier Hospital',
                'address' => 'House 42, Road 7/A, Dhanmondi, Dhaka-1209',
                'contact_person' => 'Dr. Shamsul Huda',
                'contact_phone' => '+880 1819-334455',
                'contact_email' => 'admin@dhakapremierhospital.com',
                'status' => 'active',
            ]
        );

        $cBsl = Company::firstOrCreate(
            ['code' => 'BSL'],
            [
                'name' => 'Bengal Shipping & Logistics',
                'address' => 'Agrabad C/A, Chittagong-4100',
                'contact_person' => 'Jashim Uddin',
                'contact_phone' => '+880 1912-778899',
                'contact_email' => 'fleet@bengalshipping.com',
                'status' => 'active',
            ]
        );

        // 4. Users
        $defaultPassword = Hash::make('password123');

        $uAdmin = User::firstOrCreate(
            ['email' => 'admin@glade.com'],
            [
                'name' => 'System Administrator',
                'password' => $defaultPassword,
                'role_id' => $roleModels['super_admin']->id,
                'phone' => '+880 1700-000001',
                'avatar' => 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                'is_active' => true,
            ]
        );

        $uManager = User::firstOrCreate(
            ['email' => 'manager@glade.com'],
            [
                'name' => 'Khurshid Alam (Service Manager)',
                'password' => $defaultPassword,
                'role_id' => $roleModels['service_manager']->id,
                'phone' => '+880 1700-000002',
                'avatar' => 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                'is_active' => true,
            ]
        );

        $uInventory = User::firstOrCreate(
            ['email' => 'inventory@glade.com'],
            [
                'name' => 'Nazmul Huda (Inventory Manager)',
                'password' => $defaultPassword,
                'role_id' => $roleModels['inventory_manager']->id,
                'phone' => '+880 1700-000003',
                'avatar' => 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
                'is_active' => true,
            ]
        );

        $uTech = User::firstOrCreate(
            ['email' => 'technician@glade.com'],
            [
                'name' => 'Rafiqul Islam (Lead Technician)',
                'password' => $defaultPassword,
                'role_id' => $roleModels['technician']->id,
                'phone' => '+880 1700-000004',
                'avatar' => 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150&auto=format&fit=crop&q=80',
                'is_active' => true,
            ]
        );

        $uViewer = User::firstOrCreate(
            ['email' => 'client@glade.com'],
            [
                'name' => 'Apex Facilities Officer',
                'password' => $defaultPassword,
                'role_id' => $roleModels['viewer']->id,
                'company_id' => $cApex->id,
                'phone' => '+880 1700-000005',
                'avatar' => 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
                'is_active' => true,
            ]
        );

        // 5. Locations
        $locApex1 = Location::firstOrCreate(
            ['company_id' => $cApex->id, 'code' => 'APX-HQ-FL14'],
            [
                'name' => 'Apex Head Office - Floor 14',
                'address' => 'Level 14, Apex Tower, Motijheel, Dhaka',
                'description' => 'Main Executive and Operations Floor',
                'status' => 'active',
            ]
        );

        $locApex2 = Location::firstOrCreate(
            ['company_id' => $cApex->id, 'code' => 'APX-GLN-01'],
            [
                'name' => 'Apex Gulshan Corporate Branch',
                'address' => 'Plot 28, Gulshan Avenue, Dhaka-1212',
                'description' => 'Wealth Management & Corporate Banking',
                'status' => 'active',
            ]
        );

        $locDph1 = Location::firstOrCreate(
            ['company_id' => $cDph->id, 'code' => 'DPH-MAIN-DHN'],
            [
                'name' => 'Dhaka Premier Main Hospital - Building A',
                'address' => 'House 42, Dhanmondi, Dhaka',
                'description' => 'Outpatient and Diagnostics Wing',
                'status' => 'active',
            ]
        );

        $locDph2 = Location::firstOrCreate(
            ['company_id' => $cDph->id, 'code' => 'DPH-ER-DEPOT'],
            [
                'name' => 'Dhaka Premier Emergency Depot',
                'address' => 'Ground Floor, Emergency Wing, Dhanmondi',
                'description' => '24/7 Triage and Pharmacy Printing',
                'status' => 'active',
            ]
        );

        $locBsl1 = Location::firstOrCreate(
            ['company_id' => $cBsl->id, 'code' => 'BSL-CTG-PORT'],
            [
                'name' => 'Bengal Chittagong Port Depot',
                'address' => 'Gate 4, Chittagong Port Authority, Chittagong',
                'description' => 'Manifests & Customs Documentation',
                'status' => 'active',
            ]
        );

        // 6. Employees
        $emp1 = Employee::firstOrCreate(
            ['employee_id' => 'EMP-101'],
            [
                'name' => 'Rafiqul Islam',
                'user_id' => $uTech->id,
                'department' => 'Field Engineering',
                'phone' => '+880 1711-556677',
                'role_title' => 'Senior Field Technician',
                'active_status' => true,
            ]
        );

        $emp2 = Employee::firstOrCreate(
            ['employee_id' => 'EMP-102'],
            [
                'name' => 'Kazi Tanvir',
                'department' => 'Technical Support',
                'phone' => '+880 1812-667788',
                'role_title' => 'Hardware Support Engineer',
                'active_status' => true,
            ]
        );

        $emp3 = Employee::firstOrCreate(
            ['employee_id' => 'EMP-103'],
            [
                'name' => 'Shaila Ahmed',
                'department' => 'Preventive Maintenance',
                'phone' => '+880 1913-778899',
                'role_title' => 'Maintenance Specialist',
                'active_status' => true,
            ]
        );

        // 7. Printer Categories
        $catLaser = PrinterCategory::firstOrCreate(
            ['code' => 'LASER'],
            ['name' => 'Laser Printer', 'description' => 'High speed monochrome and color electrophotographic printers', 'status' => 'active']
        );
        $catInkjet = PrinterCategory::firstOrCreate(
            ['code' => 'INKJET'],
            ['name' => 'Inkjet Printer', 'description' => 'Continuous ink tank and cartridge inkjet systems', 'status' => 'active']
        );
        $catMfp = PrinterCategory::firstOrCreate(
            ['code' => 'MFP'],
            ['name' => 'Multifunction Printer', 'description' => 'Heavy duty Print/Scan/Copy enterprise units', 'status' => 'active']
        );
        $catDot = PrinterCategory::firstOrCreate(
            ['code' => 'DOTMATRIX'],
            ['name' => 'Dot Matrix Printer', 'description' => 'Impact multi-part carbon copy receipt/invoice printers', 'status' => 'active']
        );
        $catLabel = PrinterCategory::firstOrCreate(
            ['code' => 'LABEL'],
            ['name' => 'Label & Barcode Printer', 'description' => 'Direct thermal and thermal transfer label printers', 'status' => 'active']
        );

        // 8. Printer Models
        $modelHpM608 = PrinterModel::firstOrCreate(
            ['brand' => 'HP', 'model_name' => 'LaserJet Enterprise M608dn'],
            [
                'printer_category_id' => $catLaser->id,
                'specifications' => 'Monochrome Laser, 65 ppm, Gigabit Ethernet, 1200 dpi',
                'notes' => 'Heavy duty enterprise workgroup printer',
                'status' => 'active',
            ]
        );

        $modelHpM404 = PrinterModel::firstOrCreate(
            ['brand' => 'HP', 'model_name' => 'LaserJet Pro M404dw'],
            [
                'printer_category_id' => $catLaser->id,
                'specifications' => 'Monochrome Laser, 40 ppm, Dual-band Wi-Fi, Duplex',
                'notes' => 'Compact executive desktop laser',
                'status' => 'active',
            ]
        );

        $modelCanonC3835 = PrinterModel::firstOrCreate(
            ['brand' => 'Canon', 'model_name' => 'imageRUNNER ADVANCE DX C3835i'],
            [
                'printer_category_id' => $catMfp->id,
                'specifications' => 'A3 Color Laser MFP, 35 ppm, 10.1 inch Touchscreen',
                'notes' => 'Departmental central copier / scanner / printer',
                'status' => 'active',
            ]
        );

        $modelBrother6200 = PrinterModel::firstOrCreate(
            ['brand' => 'Brother', 'model_name' => 'HL-L6200DW'],
            [
                'printer_category_id' => $catLaser->id,
                'specifications' => 'Monochrome Laser, 48 ppm, Wireless & Gigabit',
                'notes' => 'High duty cycle hospital floor printer',
                'status' => 'active',
            ]
        );

        $modelEpsonL6270 = PrinterModel::firstOrCreate(
            ['brand' => 'Epson', 'model_name' => 'EcoTank L6270 All-in-One'],
            [
                'printer_category_id' => $catInkjet->id,
                'specifications' => 'Ink Tank Multi-function, Wi-Fi Direct, Auto-duplex',
                'notes' => 'Low-cost color pharmacy label and document printer',
                'status' => 'active',
            ]
        );

        $modelEpsonLq310 = PrinterModel::firstOrCreate(
            ['brand' => 'Epson', 'model_name' => 'LQ-310 24-Pin Impact'],
            [
                'printer_category_id' => $catDot->id,
                'specifications' => '24-pin impact dot matrix, 416 cps, 1+3 carbon copy',
                'notes' => 'Continuous shipping manifest and bill of lading printer',
                'status' => 'active',
            ]
        );

        // 9. Printers
        $prn1 = Printer::firstOrCreate(
            ['serial_number' => 'W3G45A-894101'],
            [
                'name' => 'Floor 14 Accounts HP M608',
                'company_id' => $cApex->id,
                'location_id' => $locApex1->id,
                'printer_model_id' => $modelHpM608->id,
                'hostname' => 'apx-fl14-hp01',
                'ip_address' => '192.168.10.45',
                'asset_id' => 'AST-8821',
                'installation_date' => '2023-04-15',
                'status' => 'active',
                'notes' => 'Primary statement printer in finance bay',
            ]
        );

        $prn2 = Printer::firstOrCreate(
            ['serial_number' => 'CN-DX38-55219'],
            [
                'name' => 'Gulshan Corporate Canon DX C3835i',
                'company_id' => $cApex->id,
                'location_id' => $locApex2->id,
                'printer_model_id' => $modelCanonC3835->id,
                'hostname' => 'apx-gln-canon01',
                'ip_address' => '192.168.20.12',
                'asset_id' => 'AST-8822',
                'installation_date' => '2023-08-10',
                'status' => 'active',
                'notes' => 'Main floor central MFP with card reader',
            ]
        );

        $prn3 = Printer::firstOrCreate(
            ['serial_number' => 'BR-6200-77123'],
            [
                'name' => 'Hospital ER Triage Brother 6200',
                'company_id' => $cDph->id,
                'location_id' => $locDph2->id,
                'printer_model_id' => $modelBrother6200->id,
                'hostname' => 'dph-er-prn01',
                'ip_address' => '10.0.4.15',
                'asset_id' => 'AST-9041',
                'installation_date' => '2024-01-20',
                'status' => 'active',
                'notes' => '24/7 Patient admission slip and ticket printer',
            ]
        );

        $prn4 = Printer::firstOrCreate(
            ['serial_number' => 'EP-L6270-44910'],
            [
                'name' => 'Dhanmondi Pharmacy Epson L6270',
                'company_id' => $cDph->id,
                'location_id' => $locDph1->id,
                'printer_model_id' => $modelEpsonL6270->id,
                'hostname' => 'dph-adm-prn02',
                'ip_address' => '10.0.4.16',
                'asset_id' => 'AST-9042',
                'installation_date' => '2024-02-14',
                'status' => 'active',
                'notes' => 'Color test prescription printing',
            ]
        );

        $prn5 = Printer::firstOrCreate(
            ['serial_number' => 'EP-LQ310-99321'],
            [
                'name' => 'Port Gate 4 Shipping Manifest LQ-310',
                'company_id' => $cBsl->id,
                'location_id' => $locBsl1->id,
                'printer_model_id' => $modelEpsonLq310->id,
                'hostname' => 'bsl-ctg-dock01',
                'ip_address' => '172.16.8.50',
                'asset_id' => 'AST-7711',
                'installation_date' => '2022-11-05',
                'status' => 'active',
                'notes' => 'Port manifest continuous carbon form',
            ]
        );

        // 10. Parts Categories
        $pcatToner = PartCategory::firstOrCreate(
            ['code' => 'TONER'],
            ['name' => 'Toner and Cartridge', 'description' => 'Laser toner cartridges, drum units, and ink tanks', 'status' => 'active']
        );
        $pcatRoller = PartCategory::firstOrCreate(
            ['code' => 'ROLLER'],
            ['name' => 'Pickup and Feed Rollers', 'description' => 'Paper pickup, feed, and separation rollers', 'status' => 'active']
        );
        $pcatFuser = PartCategory::firstOrCreate(
            ['code' => 'FUSER'],
            ['name' => 'Fuser and Heating Components', 'description' => 'Fusing units, heating elements, and pressure sleeves', 'status' => 'active']
        );
        $pcatMaint = PartCategory::firstOrCreate(
            ['code' => 'MAINT-KIT'],
            ['name' => 'Maintenance Kits', 'description' => 'Periodic service and transfer belt kits', 'status' => 'active']
        );
        $pcatElec = PartCategory::firstOrCreate(
            ['code' => 'ELECTRICAL'],
            ['name' => 'Electrical and Electronic Components', 'description' => 'Logic boards, high voltage power supplies, sensors', 'status' => 'active']
        );
        $pcatOther = PartCategory::firstOrCreate(
            ['code' => 'SPARE'],
            ['name' => 'Other Spare Parts', 'description' => 'Gears, springs, trays, and miscellaneous mechanical parts', 'status' => 'active']
        );

        // 11. Parts Master
        $partHpToner = Part::firstOrCreate(
            ['part_code' => 'PRT-HP-37A'],
            [
                'part_name' => 'HP CF237A Black LaserJet Toner Cartridge',
                'part_category_id' => $pcatToner->id,
                'unit_of_measurement' => 'Cartridge',
                'brand' => 'HP',
                'description' => 'Original high yield black toner 11,000 pages for M608dn',
                'reorder_level' => 5,
                'status' => 'active',
            ]
        );

        $partHpRoller = Part::firstOrCreate(
            ['part_code' => 'PRT-HP-R1256'],
            [
                'part_name' => 'HP RM2-1256 Tray 2 Pickup and Feed Roller Kit',
                'part_category_id' => $pcatRoller->id,
                'unit_of_measurement' => 'Set',
                'brand' => 'HP',
                'description' => 'Tray 2 & 3 paper feed and separation roller pair',
                'reorder_level' => 10,
                'status' => 'active',
            ]
        );

        $partHpFuser = Part::firstOrCreate(
            ['part_code' => 'PRT-HP-F6800'],
            [
                'part_name' => 'HP RM2-6800 220V Heating Fuser Assembly',
                'part_category_id' => $pcatFuser->id,
                'unit_of_measurement' => 'Piece',
                'brand' => 'HP',
                'description' => 'Complete 220V fusing unit for Enterprise M608 series',
                'reorder_level' => 2,
                'status' => 'active',
            ]
        );

        $partCanonToner = Part::firstOrCreate(
            ['part_code' => 'PRT-CN-NPG67BK'],
            [
                'part_name' => 'Canon NPG-67 Black Toner Cartridge',
                'part_category_id' => $pcatToner->id,
                'unit_of_measurement' => 'Bottle',
                'brand' => 'Canon',
                'description' => 'Genuine black toner for iR-ADV DX C3835i series',
                'reorder_level' => 4,
                'status' => 'active',
            ]
        );

        $partCanonRoller = Part::firstOrCreate(
            ['part_code' => 'PRT-CN-FL3-1430'],
            [
                'part_name' => 'Canon FL3-1430 Separation Roller Rubber',
                'part_category_id' => $pcatRoller->id,
                'unit_of_measurement' => 'Piece',
                'brand' => 'Canon',
                'description' => 'ADF and cassette feeding roller rubber tyre',
                'reorder_level' => 8,
                'status' => 'active',
            ]
        );

        $partBrotherToner = Part::firstOrCreate(
            ['part_code' => 'PRT-BR-TN3448'],
            [
                'part_name' => 'Brother TN-3448 Super High Yield Black Toner',
                'part_category_id' => $pcatToner->id,
                'unit_of_measurement' => 'Cartridge',
                'brand' => 'Brother',
                'description' => 'Original 8,000 pages toner cartridge for HL-L6200DW',
                'reorder_level' => 5,
                'status' => 'active',
            ]
        );

        $partBrotherFuser = Part::firstOrCreate(
            ['part_code' => 'PRT-BR-LY906'],
            [
                'part_name' => 'Brother LY9066001 Fuser Unit 230V',
                'part_category_id' => $pcatFuser->id,
                'unit_of_measurement' => 'Piece',
                'brand' => 'Brother',
                'description' => 'OEM fuser assembly for L6200 series',
                'reorder_level' => 2,
                'status' => 'active',
            ]
        );

        $partEpsonInk = Part::firstOrCreate(
            ['part_code' => 'PRT-EP-001BK'],
            [
                'part_name' => 'Epson 001 Black EcoTank Pigment Ink Bottle (127ml)',
                'part_category_id' => $pcatToner->id,
                'unit_of_measurement' => 'Bottle',
                'brand' => 'Epson',
                'description' => 'Water resistant pigment ink for L6270 series',
                'reorder_level' => 12,
                'status' => 'active',
            ]
        );

        $partEpsonRibbon = Part::firstOrCreate(
            ['part_code' => 'PRT-EP-S015639'],
            [
                'part_name' => 'Epson S015639 Fabric Ribbon Cartridge Black',
                'part_category_id' => $pcatToner->id,
                'unit_of_measurement' => 'Ribbon',
                'brand' => 'Epson',
                'description' => '4.0 million character high density ribbon for LQ-310',
                'reorder_level' => 15,
                'status' => 'active',
            ]
        );

        // 12. Compatibility Matrix (Category & Model overrides)
        // Laser category allows generic rollers & fusers
        PrinterCategoryPartCompatibility::firstOrCreate(['printer_category_id' => $catLaser->id, 'part_id' => $partHpRoller->id]);
        PrinterCategoryPartCompatibility::firstOrCreate(['printer_category_id' => $catLaser->id, 'part_id' => $partHpFuser->id]);
        PrinterCategoryPartCompatibility::firstOrCreate(['printer_category_id' => $catLaser->id, 'part_id' => $partBrotherFuser->id]);

        // Explicit Model Approvals
        // HP M608dn model approvals:
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelHpM608->id, 'part_id' => $partHpToner->id], ['is_allowed' => true, 'notes' => 'OEM Approved']);
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelHpM608->id, 'part_id' => $partHpRoller->id], ['is_allowed' => true, 'notes' => 'Standard Tray 2 Kit']);
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelHpM608->id, 'part_id' => $partHpFuser->id], ['is_allowed' => true, 'notes' => '220V Approved']);

        // Canon C3835i model approvals:
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelCanonC3835->id, 'part_id' => $partCanonToner->id], ['is_allowed' => true, 'notes' => 'Genuine Canon']);
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelCanonC3835->id, 'part_id' => $partCanonRoller->id], ['is_allowed' => true, 'notes' => 'ADF/Cassette Roller']);

        // Brother 6200 model approvals:
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelBrother6200->id, 'part_id' => $partBrotherToner->id], ['is_allowed' => true, 'notes' => 'High Yield Toner']);
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelBrother6200->id, 'part_id' => $partBrotherFuser->id], ['is_allowed' => true, 'notes' => '230V Assembly']);

        // Epson L6270 model approvals:
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelEpsonL6270->id, 'part_id' => $partEpsonInk->id], ['is_allowed' => true, 'notes' => '001 Pigment Ink']);

        // Epson LQ-310 model approvals:
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelEpsonLq310->id, 'part_id' => $partEpsonRibbon->id], ['is_allowed' => true, 'notes' => 'S015639 Ribbon']);

        // Model-specific block example: explicitly block Brother fuser on HP model
        PrinterModelPartCompatibility::firstOrCreate(['printer_model_id' => $modelHpM608->id, 'part_id' => $partBrotherFuser->id], ['is_allowed' => false, 'notes' => 'Physically Incompatible']);

        // 13. Service Work Catalog
        $works = [
            ['code' => 'SW-CLN', 'name' => 'Cleaning & Dust Removal', 'category' => 'Preventative', 'sort_order' => 1],
            ['code' => 'SW-TST', 'name' => 'Diagnostics & Print Quality Testing', 'category' => 'Testing', 'sort_order' => 2],
            ['code' => 'SW-PJR', 'name' => 'Paper Jam Clearance & Path Inspection', 'category' => 'Mechanical', 'sort_order' => 3],
            ['code' => 'SW-RIC', 'name' => 'Roller Inspection, Cleaning & Dressing', 'category' => 'Mechanical', 'sort_order' => 4],
            ['code' => 'SW-RPR', 'name' => 'Gearbox & Mechanical Assembly Repair', 'category' => 'Repair', 'sort_order' => 5],
            ['code' => 'SW-PRT', 'name' => 'Spare Part Replacement', 'category' => 'Component', 'sort_order' => 6],
            ['code' => 'SW-PM',  'name' => 'Comprehensive Preventive Maintenance', 'category' => 'Preventative', 'sort_order' => 7],
            ['code' => 'SW-FW',  'name' => 'Firmware & Network Configuration', 'category' => 'Software', 'sort_order' => 8],
        ];

        foreach ($works as $w) {
            ServiceWorkCatalog::firstOrCreate(
                ['code' => $w['code']],
                ['name' => $w['name'], 'category' => $w['category'], 'sort_order' => $w['sort_order'], 'status' => 'active']
            );
        }

        // 14. Stock Locations
        $locCentral = StockLocation::firstOrCreate(
            ['code' => 'LOC-CENTRAL'],
            [
                'name' => 'Central Warehouse & Logistics Hub',
                'type' => 'central_warehouse',
                'status' => 'active',
            ]
        );

        $locTrunk1 = StockLocation::firstOrCreate(
            ['code' => 'LOC-TRUNK-101'],
            [
                'name' => 'Rafiqul Islam (Van Trunk Stock)',
                'type' => 'technician_trunk',
                'employee_id' => $emp1->id,
                'status' => 'active',
            ]
        );

        $locDepotCtg = StockLocation::firstOrCreate(
            ['code' => 'LOC-DEPOT-CTG'],
            [
                'name' => 'Chittagong Regional Depot',
                'type' => 'depot',
                'status' => 'active',
            ]
        );

        // 15. Inventory Balances (Available = On-hand - Reserved)
        $balances = [
            // Central Warehouse
            ['loc' => $locCentral->id, 'part' => $partHpToner->id, 'on_hand' => 28, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partHpRoller->id, 'on_hand' => 45, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partHpFuser->id, 'on_hand' => 12, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partCanonToner->id, 'on_hand' => 20, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partCanonRoller->id, 'on_hand' => 35, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partBrotherToner->id, 'on_hand' => 22, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partBrotherFuser->id, 'on_hand' => 7, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partEpsonInk->id, 'on_hand' => 60, 'reserved' => 0],
            ['loc' => $locCentral->id, 'part' => $partEpsonRibbon->id, 'on_hand' => 40, 'reserved' => 0],

            // Rafiqul Islam Trunk Stock (mobile kit)
            ['loc' => $locTrunk1->id, 'part' => $partHpToner->id, 'on_hand' => 4, 'reserved' => 0],
            ['loc' => $locTrunk1->id, 'part' => $partHpRoller->id, 'on_hand' => 6, 'reserved' => 0],
            ['loc' => $locTrunk1->id, 'part' => $partCanonRoller->id, 'on_hand' => 4, 'reserved' => 0],
            ['loc' => $locTrunk1->id, 'part' => $partBrotherToner->id, 'on_hand' => 3, 'reserved' => 0],
            ['loc' => $locTrunk1->id, 'part' => $partEpsonRibbon->id, 'on_hand' => 5, 'reserved' => 0],
        ];

        foreach ($balances as $b) {
            InventoryBalance::updateOrCreate(
                ['stock_location_id' => $b['loc'], 'part_id' => $b['part']],
                ['on_hand_quantity' => $b['on_hand'], 'reserved_quantity' => $b['reserved']]
            );
        }

        // 16. Realistic Multi-Month Service Activity, Pending Approvals & Transfers (idempotent)
        if (!InventoryTransaction::where('idempotency_key', 'like', 'SEED-SR-%')->exists()) {
            $workIds = ServiceWorkCatalog::orderBy('sort_order')->pluck('id')->toArray();
            $pickWorks = fn($count) => array_slice($workIds, 0, max(1, min($count, count($workIds))));

            // Make two items intentionally low-stock so Priority Restock widget shines
            InventoryBalance::updateOrCreate(
                ['stock_location_id' => $locCentral->id, 'part_id' => $partBrotherFuser->id],
                ['on_hand_quantity' => 1, 'reserved_quantity' => 0]
            );
            InventoryBalance::updateOrCreate(
                ['stock_location_id' => $locCentral->id, 'part_id' => $partHpFuser->id],
                ['on_hand_quantity' => 2, 'reserved_quantity' => 0]
            );

            $historySeed = [
                ['months_ago' => 5, 'day' => 12, 'time' => '09:30', 'company' => $cApex, 'loc' => $locApex1, 'emp' => $emp1, 'printer' => $prn1, 'part' => $partHpToner, 'qty' => 2, 'note' => 'Replaced black toner cartridge and calibrated drum density.'],
                ['months_ago' => 4, 'day' => 8,  'time' => '11:00', 'company' => $cDph,  'loc' => $locDph2,  'emp' => $emp2, 'printer' => $prn3, 'part' => $partBrotherToner, 'qty' => 2, 'note' => 'Emergency triage printer serviced; cleared paper path dust.'],
                ['months_ago' => 4, 'day' => 21, 'time' => '14:15', 'company' => $cBsl,  'loc' => $locBsl1,  'emp' => $emp3, 'printer' => $prn5, 'part' => $partEpsonRibbon, 'qty' => 3, 'note' => 'Dot matrix ribbon replaced; tested 4-ply carbon manifest feed.'],
                ['months_ago' => 3, 'day' => 15, 'time' => '10:00', 'company' => $cApex, 'loc' => $locApex2, 'emp' => $emp1, 'printer' => $prn2, 'part' => $partCanonToner, 'qty' => 1, 'note' => 'Full color MFP preventive maintenance and toner replacement.'],
                ['months_ago' => 2, 'day' => 6,  'time' => '13:30', 'company' => $cDph,  'loc' => $locDph1,  'emp' => $emp2, 'printer' => $prn4, 'part' => $partEpsonInk, 'qty' => 4, 'note' => 'Refilled EcoTank pigment black reservoir and cleaned nozzle head.'],
                ['months_ago' => 2, 'day' => 19, 'time' => '15:00', 'company' => $cApex, 'loc' => $locApex1, 'emp' => $emp3, 'printer' => $prn1, 'part' => $partHpRoller, 'qty' => 2, 'note' => 'Replaced worn Tray 2 pickup roller kit to stop multi-feeds.'],
                ['months_ago' => 1, 'day' => 11, 'time' => '09:45', 'company' => $cApex, 'loc' => $locApex2, 'emp' => $emp1, 'printer' => $prn2, 'part' => $partCanonRoller, 'qty' => 2, 'note' => 'ADF separation roller dressed and duplex guide aligned.'],
                ['months_ago' => 0, 'day' => max(1, min(now()->day, 5)), 'time' => '10:15', 'company' => $cDph, 'loc' => $locDph2, 'emp' => $emp1, 'printer' => $prn3, 'part' => $partBrotherToner, 'qty' => 1, 'note' => 'Monthly preventive check completed; print output crisp.'],
            ];

            $seq = ServiceReport::count() + 1;
            foreach ($historySeed as $row) {
                $dt = Carbon::now()->subMonths($row['months_ago'])->setDay(min($row['day'], Carbon::now()->subMonths($row['months_ago'])->daysInMonth));
                $repNo = 'SR-' . $dt->format('Ym') . '-' . str_pad((string)$seq++, 5, '0', STR_PAD_LEFT);
                while (ServiceReport::where('report_number', $repNo)->exists()) {
                    $repNo = 'SR-' . $dt->format('Ym') . '-' . str_pad((string)$seq++, 5, '0', STR_PAD_LEFT);
                }
                $report = ServiceReport::create([
                    'report_number' => $repNo,
                    'company_id' => $row['company']->id,
                    'employee_id' => $row['emp']->id,
                    'location_id' => $row['loc']->id,
                    'service_date' => $dt->toDateString(),
                    'start_time' => $row['time'],
                    'status' => 'approved',
                    'overall_visit_note' => 'Scheduled enterprise maintenance visit completed on time.',
                    'created_by' => $uTech->id,
                    'submitted_by' => $uTech->id,
                    'submitted_at' => $dt->copy()->addHours(2),
                    'approved_by' => $uManager->id,
                    'approved_at' => $dt->copy()->addHours(4),
                ]);

                $rp = ServiceReportPrinter::create([
                    'service_report_id' => $report->id,
                    'printer_id' => $row['printer']->id,
                    'problem_complaint' => 'Routine maintenance & consumable wear',
                    'work_performed_details' => $row['note'],
                    'findings_test_results' => 'Diagnostics passed; 10-page test run clean.',
                    'recommendations' => 'Keep monthly cleaning cadence.',
                    'service_history_note' => $row['note'],
                ]);

                foreach ($pickWorks(3) as $wid) {
                    ServiceReportWorkItem::create([
                        'service_report_printer_id' => $rp->id,
                        'service_work_catalog_id' => $wid,
                    ]);
                }

                ServiceReportPart::create([
                    'service_report_printer_id' => $rp->id,
                    'part_id' => $row['part']->id,
                    'stock_location_id' => $locCentral->id,
                    'quantity' => $row['qty'],
                    'status' => 'consumed',
                ]);

                PrinterServiceHistory::create([
                    'printer_id' => $row['printer']->id,
                    'service_report_id' => $report->id,
                    'service_report_printer_id' => $rp->id,
                    'service_date' => $dt->toDateString(),
                    'employee_id' => $row['emp']->id,
                    'service_history_note' => $row['note'],
                    'parts_used_summary' => "{$row['part']->part_name} (Qty: {$row['qty']})",
                    'work_items_summary' => 'Cleaning, Diagnostics & Part Replacement',
                ]);

                $bal = InventoryBalance::where('stock_location_id', $locCentral->id)->where('part_id', $row['part']->id)->first();
                $onHandAfter = $bal ? (int)$bal->on_hand_quantity : 0;
                InventoryTransaction::create([
                    'transaction_type' => 'service_consumed',
                    'stock_location_id' => $locCentral->id,
                    'part_id' => $row['part']->id,
                    'quantity' => -$row['qty'],
                    'on_hand_before' => $onHandAfter + $row['qty'],
                    'on_hand_after' => $onHandAfter,
                    'reserved_before' => 0,
                    'reserved_after' => 0,
                    'reference_type' => 'service_report',
                    'reference_id' => $report->id,
                    'idempotency_key' => "SEED-SR-{$report->id}-P{$row['part']->id}",
                    'notes' => "Service consumption for Report {$repNo}",
                    'created_by' => $uManager->id,
                    'created_at' => $dt->copy()->addHours(4),
                    'updated_at' => $dt->copy()->addHours(4),
                ]);
            }

            // 1 Correction Required report
            $corrDt = Carbon::now()->subDays(3);
            $corrReport = ServiceReport::create([
                'report_number' => 'SR-' . $corrDt->format('Ym') . '-' . str_pad((string)$seq++, 5, '0', STR_PAD_LEFT),
                'company_id' => $cBsl->id,
                'employee_id' => $emp2->id,
                'location_id' => $locBsl1->id,
                'service_date' => $corrDt->toDateString(),
                'start_time' => '16:00',
                'status' => 'correction_required',
                'overall_visit_note' => 'Ribbon replaced at Port Gate 4.',
                'correction_notes' => 'Please verify the serial override sticker and attach a test print photo.',
                'created_by' => $uTech->id,
                'submitted_by' => $uTech->id,
                'submitted_at' => $corrDt->copy()->addHours(1),
            ]);
            ServiceReportPrinter::create([
                'service_report_id' => $corrReport->id,
                'printer_id' => $prn5->id,
                'problem_complaint' => 'Faint print output on manifest forms',
                'work_performed_details' => 'Swapped ribbon cartridge and adjusted platen gap.',
                'service_history_note' => 'Awaiting test print attachment.',
            ]);

            // 2 Live Pending Approval reports with active stock reservations
            $pendingDefs = [
                ['company' => $cApex, 'loc' => $locApex1, 'emp' => $emp1, 'printer' => $prn1, 'part' => $partHpToner, 'qty' => 2, 'stockLoc' => $locTrunk1, 'time' => '10:30', 'note' => 'Replaced CF237A toner during urgent statement batch run.'],
                ['company' => $cDph,  'loc' => $locDph2,  'emp' => $emp1, 'printer' => $prn3, 'part' => $partBrotherToner, 'qty' => 1, 'stockLoc' => $locTrunk1, 'time' => '14:00', 'note' => 'Installed fresh TN-3448 toner in ER Triage unit.'],
            ];

            foreach ($pendingDefs as $pd) {
                $nowDt = Carbon::now();
                $pNo = 'SR-' . $nowDt->format('Ym') . '-' . str_pad((string)$seq++, 5, '0', STR_PAD_LEFT);
                $pRep = ServiceReport::create([
                    'report_number' => $pNo,
                    'company_id' => $pd['company']->id,
                    'employee_id' => $pd['emp']->id,
                    'location_id' => $pd['loc']->id,
                    'service_date' => $nowDt->toDateString(),
                    'start_time' => $pd['time'],
                    'status' => 'submitted',
                    'overall_visit_note' => 'Field visit completed — submitted for manager approval.',
                    'created_by' => $uTech->id,
                    'submitted_by' => $uTech->id,
                    'submitted_at' => $nowDt,
                ]);
                $prp = ServiceReportPrinter::create([
                    'service_report_id' => $pRep->id,
                    'printer_id' => $pd['printer']->id,
                    'problem_complaint' => 'Low toner warning on display',
                    'work_performed_details' => $pd['note'],
                    'findings_test_results' => 'Print quality restored to 100%.',
                    'service_history_note' => $pd['note'],
                ]);
                foreach ($pickWorks(2) as $wid) {
                    ServiceReportWorkItem::create([
                        'service_report_printer_id' => $prp->id,
                        'service_work_catalog_id' => $wid,
                    ]);
                }
                $srPart = ServiceReportPart::create([
                    'service_report_printer_id' => $prp->id,
                    'part_id' => $pd['part']->id,
                    'stock_location_id' => $pd['stockLoc']->id,
                    'quantity' => $pd['qty'],
                    'status' => 'reserved',
                ]);
                InventoryReservation::create([
                    'service_report_id' => $pRep->id,
                    'service_report_printer_id' => $prp->id,
                    'service_report_part_id' => $srPart->id,
                    'stock_location_id' => $pd['stockLoc']->id,
                    'part_id' => $pd['part']->id,
                    'quantity' => $pd['qty'],
                    'status' => 'active',
                ]);
                $tBal = InventoryBalance::where('stock_location_id', $pd['stockLoc']->id)->where('part_id', $pd['part']->id)->first();
                if ($tBal) {
                    $tBal->reserved_quantity += $pd['qty'];
                    $tBal->save();
                }
            }

            // 2 Historical Stock Transfers
            StockTransfer::create([
                'transfer_number' => 'TRF-' . date('Ymd') . '-KIT01',
                'from_location_id' => $locCentral->id,
                'to_location_id' => $locTrunk1->id,
                'part_id' => $partHpToner->id,
                'quantity' => 4,
                'status' => 'completed',
                'transferred_by' => $uInventory->id,
                'received_by' => $uTech->id,
                'notes' => 'Weekly van trunk replenishment for Motijheel route',
            ]);
            StockTransfer::create([
                'transfer_number' => 'TRF-' . date('Ymd') . '-CTG02',
                'from_location_id' => $locCentral->id,
                'to_location_id' => $locDepotCtg->id,
                'part_id' => $partEpsonRibbon->id,
                'quantity' => 10,
                'status' => 'completed',
                'transferred_by' => $uInventory->id,
                'received_by' => $uManager->id,
                'notes' => 'Chittagong port depot buffer stock transfer',
            ]);
        }

        AuditLog::create([
            'user_id' => $uAdmin->id,
            'action' => 'seed_system_database',
            'entity_type' => 'System',
            'entity_id' => '1',
            'new_values' => ['message' => 'Initial database seeded with realistic master data, RBAC roles, printers, parts, and stock balances'],
            'ip_address' => '127.0.0.1',
            'user_agent' => 'SystemSeeder/1.0',
        ]);
    }
}
