<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role_id',
        'company_id',
        'phone',
        'avatar',
        'is_active',
        'has_custom_permissions',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'has_custom_permissions' => 'boolean',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function employee()
    {
        return $this->hasOne(Employee::class);
    }

    public function hasRole(string|array $roles): bool
    {
        if (!$this->role) {
            return false;
        }

        if (is_array($roles)) {
            return in_array($this->role->name, $roles);
        }

        return $this->role->name === $roles;
    }

    public function isSuperAdmin(): bool
    {
        return $this->hasRole('super_admin');
    }

    public function isServiceManager(): bool
    {
        return $this->hasRole(['super_admin', 'service_manager']);
    }

    public function isInventoryManager(): bool
    {
        return $this->hasRole(['super_admin', 'inventory_manager']);
    }

    public function isTechnician(): bool
    {
        return $this->hasRole('technician');
    }

    public const AVAILABLE_PERMISSIONS = [
        'service_reports.view' => [
            'category' => 'Service Reports',
            'category_bn' => 'সার্ভিস রিপোর্ট',
            'label' => 'View Service Reports',
            'label_bn' => 'সার্ভিস রিপোর্ট দেখুন',
            'description' => 'View list, details, and history of all service reports',
            'description_bn' => 'সকল রিপোর্ট ও হিস্ট্রি দেখার অনুমতি',
        ],
        'service_reports.create' => [
            'category' => 'Service Reports',
            'category_bn' => 'সার্ভিস রিপোর্ট',
            'label' => 'Create / Submit Reports',
            'label_bn' => 'নতুন রিপোর্ট তৈরি ও সাবমিট',
            'description' => 'Access 8-step wizard to submit new service visits',
            'description_bn' => 'সার্ভিস রিপোর্ট তৈরির ৮-ধাপ উইজার্ড ব্যবহার',
        ],
        'service_reports.approve' => [
            'category' => 'Service Reports',
            'category_bn' => 'সার্ভিস রিপোর্ট',
            'label' => 'Approve Reports',
            'label_bn' => 'রিপোর্ট অনুমোদন',
            'description' => 'Approve submitted reports and finalize stock deductions',
            'description_bn' => 'রিপোর্ট অনুমোদন ও ফাইনাল স্টক কনজিউম করা',
        ],
        'service_reports.reject' => [
            'category' => 'Service Reports',
            'category_bn' => 'সার্ভিস রিপোর্ট',
            'label' => 'Reject / Request Correction',
            'label_bn' => 'রিপোর্ট প্রত্যাখ্যান / সংশোধন',
            'description' => 'Reject reports or return them to technician for correction',
            'description_bn' => 'রিপোর্ট সংশোধন বা বাতিল করার অনুমতি',
        ],
        'service_reports.export' => [
            'category' => 'Service Reports',
            'category_bn' => 'সার্ভিস রিপোর্ট',
            'label' => 'Export & Print',
            'label_bn' => 'এক্সপোর্ট ও প্রিন্ট',
            'description' => 'Download Excel, CSV, and formatted printable PDF reports',
            'description_bn' => 'এক্সেল, সিএসভি ও প্রিন্ট ভিউ ডাউনলোড করা',
        ],
        'printers.view' => [
            'category' => 'Printers & Models',
            'category_bn' => 'প্রিন্টার ও মডেল',
            'label' => 'View Printers & History',
            'label_bn' => 'প্রিন্টার ও ইতিহাস দেখুন',
            'description' => 'View deployed printers, serial numbers, and life-cycle history',
            'description_bn' => 'প্রিন্টার লিস্ট, সিরিয়াল ও সার্ভিস হিস্ট্রি দেখা',
        ],
        'printers.manage' => [
            'category' => 'Printers & Models',
            'category_bn' => 'প্রিন্টার ও মডেল',
            'label' => 'Manage Printers & Models',
            'label_bn' => 'প্রিন্টার ও মডেল পরিচালনা',
            'description' => 'Add, edit, decommission printers, manage printer models',
            'description_bn' => 'নতুন প্রিন্টার যোগ, এডিট এবং মডেল পরিচালনা',
        ],
        'inventory.view' => [
            'category' => 'Inventory & Stock',
            'category_bn' => 'ইনভেন্টরি ও স্টক',
            'label' => 'View Stock Balances',
            'label_bn' => 'স্টক ব্যালেন্স দেখুন',
            'description' => 'View on-hand, reserved, available balances and transactions',
            'description_bn' => 'গোডাউন ও টেকনিশিয়ান স্টক ব্যালেন্স দেখা',
        ],
        'inventory.transfer' => [
            'category' => 'Inventory & Stock',
            'category_bn' => 'ইনভেন্টরি ও স্টক',
            'label' => 'Stock Transfers & Adjustments',
            'label_bn' => 'স্টক স্থানান্তর ও অ্যাডজাস্টমেন্ট',
            'description' => 'Initiate inter-location transfers, physical count adjustments',
            'description_bn' => 'স্থানান্তর ও ফিজিক্যাল অ্যাডজাস্টমেন্ট করার অনুমতি',
        ],
        'parts.manage' => [
            'category' => 'Inventory & Stock',
            'category_bn' => 'ইনভেন্টরি ও স্টক',
            'label' => 'Manage Spare Parts Catalog',
            'label_bn' => 'স্পেয়ার পার্টস ক্যাটালগ পরিচালনা',
            'description' => 'Add/edit parts, part numbers, 2-tier compatibility rules',
            'description_bn' => 'নতুন পার্ট যোগ, এডিট ও কম্প্যাটিবিলিটি ম্যাট্রিক্স পরিচালনা',
        ],
        'companies.manage' => [
            'category' => 'Master Data',
            'category_bn' => 'মাস্টার ডাটা',
            'label' => 'Manage Companies & Locations',
            'label_bn' => 'কোম্পানি ও ব্রাঞ্চ পরিচালনা',
            'description' => 'Create and edit client companies, branches, contact points',
            'description_bn' => 'ক্লায়েন্ট কোম্পানি ও ব্রাঞ্চ তথ্য এডিট করা',
        ],
        'personnel.manage' => [
            'category' => 'Master Data',
            'category_bn' => 'মাস্টার ডাটা',
            'label' => 'Manage Technicians & Employees',
            'label_bn' => 'টেকনিশিয়ান ও কর্মী পরিচালনা',
            'description' => 'Register technicians, assign designations and phone numbers',
            'description_bn' => 'ফিল্ড টেকনিশিয়ান ও কর্মচারী নিবন্ধন পরিচালনা',
        ],
        'permissions.manage' => [
            'category' => 'Administration',
            'category_bn' => 'সিস্টেম অ্যাডমিন',
            'label' => 'Manage User Permissions',
            'label_bn' => 'অনুমতি নিয়ন্ত্রণ (Permission Control)',
            'description' => 'Grant or revoke fine-grained permissions for all staff members',
            'description_bn' => 'কর্মীদের অনুমতি নির্ধারণ বা বাতিল করার বিশেষ ক্ষমতা',
        ],
        'settings.manage' => [
            'category' => 'Administration',
            'category_bn' => 'সিস্টেম অ্যাডমিন',
            'label' => 'System Settings',
            'label_bn' => 'সিস্টেম কনফিগারেশন',
            'description' => 'Modify business rules, SLA defaults, and system parameters',
            'description_bn' => 'কোম্পানির গ্লোবাল সেটিংস ও নিয়মকানুন পরিবর্তন',
        ],
    ];

    public function permissions()
    {
        return $this->hasMany(UserPermission::class);
    }

    public function getAllPermissions(): array
    {
        if ($this->isSuperAdmin()) {
            return array_keys(self::AVAILABLE_PERMISSIONS);
        }

        if ($this->has_custom_permissions) {
            return $this->permissions()->pluck('permission')->toArray();
        }

        $explicit = $this->permissions()->pluck('permission')->toArray();
        if (!empty($explicit)) {
            return $explicit;
        }

        // Default role-based permissions fallback
        $role = $this->role?->name;
        return match ($role) {
            'super_admin' => array_keys(self::AVAILABLE_PERMISSIONS),
            'service_manager' => [
                'service_reports.view',
                'service_reports.create',
                'service_reports.approve',
                'service_reports.reject',
                'service_reports.export',
                'printers.view',
                'printers.manage',
                'inventory.view',
                'parts.manage',
                'companies.manage',
                'personnel.manage',
            ],
            'technician' => [
                'service_reports.view',
                'service_reports.create',
                'service_reports.export',
                'printers.view',
                'inventory.view',
            ],
            'inventory_manager' => [
                'service_reports.view',
                'printers.view',
                'inventory.view',
                'inventory.transfer',
                'parts.manage',
            ],
            'viewer' => [
                'service_reports.view',
                'service_reports.export',
                'printers.view',
                'inventory.view',
            ],
            default => [
                'service_reports.view',
                'printers.view',
            ],
        };
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        return in_array($permission, $this->getAllPermissions());
    }

    public function canApproveReports(): bool
    {
        return $this->hasPermission('service_reports.approve');
    }

    public function canSubmitReports(): bool
    {
        if (!$this->hasPermission('service_reports.create')) {
            return false;
        }

        if ($this->isTechnician() && !SystemSetting::get('technician_self_service_enabled', true)) {
            return false;
        }

        return true;
    }
}
