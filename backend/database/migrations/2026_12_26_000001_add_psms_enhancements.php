<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'has_custom_permissions')) {
            Schema::table('users', function (Blueprint $table) {
                $table->boolean('has_custom_permissions')->default(false)->after('is_active');
            });
        }

        if (!Schema::hasColumn('service_reports', 'start_time')) {
            Schema::table('service_reports', function (Blueprint $table) {
                $table->string('start_time', 20)->nullable()->after('service_date');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'has_custom_permissions')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('has_custom_permissions');
            });
        }

        if (Schema::hasColumn('service_reports', 'start_time')) {
            Schema::table('service_reports', function (Blueprint $table) {
                $table->dropColumn('start_time');
            });
        }
    }
};
