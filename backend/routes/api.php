<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CompanyController;
use App\Http\Controllers\Api\CompatibilityController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\PartCategoryController;
use App\Http\Controllers\Api\PartController;
use App\Http\Controllers\Api\PrinterCategoryController;
use App\Http\Controllers\Api\PrinterController;
use App\Http\Controllers\Api\PrinterModelController;
use App\Http\Controllers\Api\SearchController;
use App\Http\Controllers\Api\ServiceReportController;
use App\Http\Controllers\Api\ServiceWorkCatalogController;
use App\Http\Controllers\Api\StockLocationController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\UserPermissionController;
use Illuminate\Support\Facades\Route;

// Public Auth routes
Route::post('/auth/login', [AuthController::class, 'login']);

// Protected routes (Sanctum authentication)
Route::middleware('auth:sanctum')->group(function () {
    // Auth profile & User Permissions Management
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::match(['post', 'put'], '/auth/profile', [AuthController::class, 'updateProfile']);

    Route::get('/users', [AuthController::class, 'users'])
        ->middleware('permission:permissions.manage,personnel.manage');
    Route::post('/users', [AuthController::class, 'createUser'])
        ->middleware('permission:permissions.manage');
    Route::match(['post', 'put'], '/users/{user}', [AuthController::class, 'updateUser'])
        ->middleware('permission:permissions.manage');
    Route::delete('/users/{user}', [AuthController::class, 'deleteUser'])
        ->middleware('permission:permissions.manage');

    Route::get('/permissions/available', [UserPermissionController::class, 'availablePermissions']);
    Route::get('/users-permissions', [UserPermissionController::class, 'index'])
        ->middleware('permission:permissions.manage');
    Route::put('/users/{user}/permissions', [UserPermissionController::class, 'update'])
        ->middleware('permission:permissions.manage');

    // Dashboard metrics & Global Search
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
    Route::get('/search', [SearchController::class, 'index']);

    // Companies & Locations
    Route::apiResource('companies', CompanyController::class);
    Route::apiResource('locations', LocationController::class);

    // Employees / Personnel
    Route::apiResource('employees', EmployeeController::class);

    // Printer Master Modules
    Route::apiResource('printer-categories', PrinterCategoryController::class);
    Route::apiResource('printer-models', PrinterModelController::class);
    Route::get('printer-models/{printerModel}/compatible-parts', [PrinterModelController::class, 'compatibleParts']);

    Route::apiResource('printers', PrinterController::class);
    Route::get('printers/{printer}/compatible-parts', [PrinterController::class, 'compatibleParts']);
    Route::get('printers/{printer}/history', [PrinterController::class, 'history']);

    // Parts Master & Categories
    Route::apiResource('part-categories', PartCategoryController::class);
    Route::apiResource('parts', PartController::class);

    // Compatibility Matrix Management
    Route::get('compatibilities/categories', [CompatibilityController::class, 'categoryIndex']);
    Route::post('compatibilities/categories', [CompatibilityController::class, 'storeCategory']);
    Route::delete('compatibilities/categories/{id}', [CompatibilityController::class, 'destroyCategory']);

    Route::get('compatibilities/models', [CompatibilityController::class, 'modelIndex']);
    Route::post('compatibilities/models', [CompatibilityController::class, 'storeModel']);
    Route::delete('compatibilities/models/{id}', [CompatibilityController::class, 'destroyModel']);

    // Service Work Activities Catalog
    Route::apiResource('service-work-catalog', ServiceWorkCatalogController::class);

    // Stock Locations & Inventory Management
    Route::apiResource('stock-locations', StockLocationController::class);
    Route::get('inventory/balances', [InventoryController::class, 'index'])
        ->middleware('permission:inventory.view');
    Route::get('inventory/low-stock', [InventoryController::class, 'lowStock'])
        ->middleware('permission:inventory.view');
    Route::get('inventory/transactions', [InventoryController::class, 'transactions'])
        ->middleware('permission:inventory.view');
    Route::get('inventory/transfers', [InventoryController::class, 'transfers'])
        ->middleware('permission:inventory.view');
    Route::post('inventory/transfers', [InventoryController::class, 'createTransfer'])
        ->middleware('permission:inventory.transfer');
    Route::post('inventory/batch-transfer', [InventoryController::class, 'batchTransfer'])
        ->middleware('permission:inventory.transfer');
    Route::post('inventory/adjust', [InventoryController::class, 'adjustStock'])
        ->middleware('permission:inventory.transfer');

    // Service Reports Export & Printable (Protected)
    Route::get('/service-reports/export/csv', [ServiceReportController::class, 'exportCsv'])
        ->middleware('permission:service_reports.export');
    Route::get('/service-reports/export/excel', [ServiceReportController::class, 'exportExcel'])
        ->middleware('permission:service_reports.export');
    Route::get('/service-reports/{serviceReport}/printable', [ServiceReportController::class, 'printable'])
        ->middleware('permission:service_reports.export');

    // Service Reports Workflow
    Route::apiResource('service-reports', ServiceReportController::class)->except(['destroy']);
    Route::post('service-reports/{serviceReport}/approve', [ServiceReportController::class, 'approve']);
    Route::post('service-reports/{serviceReport}/reject', [ServiceReportController::class, 'reject']);
    Route::post('service-reports/{serviceReport}/correction', [ServiceReportController::class, 'correction']);
    Route::post('service-reports/{serviceReport}/attachments', [ServiceReportController::class, 'uploadAttachment']);
    Route::delete('service-reports/{serviceReport}/attachments/{attachment}', [ServiceReportController::class, 'deleteAttachment']);

    // System Settings & Audit Logs
    Route::get('settings', [SystemSettingController::class, 'index']);
    Route::put('settings', [SystemSettingController::class, 'update'])
        ->middleware('permission:settings.manage');
    Route::get('audit-logs', [AuditLogController::class, 'index'])
        ->middleware('permission:settings.manage');
});
