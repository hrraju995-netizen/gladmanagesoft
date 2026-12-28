<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ServiceReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'report_number',
        'company_id',
        'employee_id',
        'location_id',
        'service_date',
        'start_time',
        'status',
        'overall_visit_note',
        'created_by',
        'submitted_at',
        'submitted_by',
        'approved_at',
        'approved_by',
        'rejected_at',
        'rejected_by',
        'rejection_reason',
        'correction_notes',
    ];

    protected $casts = [
        'service_date' => 'date',
        'submitted_at' => 'datetime',
        'approved_at' => 'datetime',
        'rejected_at' => 'datetime',
    ];

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }

    public function location()
    {
        return $this->belongsTo(Location::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function submitter()
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function reportPrinters()
    {
        return $this->hasMany(ServiceReportPrinter::class);
    }

    public function reservations()
    {
        return $this->hasMany(InventoryReservation::class);
    }

    public function attachments()
    {
        return $this->hasMany(ReportAttachment::class);
    }
}
