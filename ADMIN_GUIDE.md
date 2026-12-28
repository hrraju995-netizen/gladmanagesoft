# Glade PSMS — Administrator & Operations Guide

## 1. Overview & Architecture

The Printer Service Management System (PSMS) is built to provide an enterprise-grade platform for managing commercial printer fleets, multi-printer service reports, stock inventory with atomic reservation, and strict part compatibility governance.

### Architectural Breakdown
- **Backend:** Laravel 11 PHP REST API with Laravel Sanctum tokens, PostgreSQL database driver, row-level concurrency locking, and atomic transactions.
- **Frontend:** Next.js 16 (React 19, TypeScript), Tailwind CSS, Lucide icons, and bilingual support (English & Bengali).
- **Database:** PostgreSQL 16 (`glade_psms`) with normalized schema (25+ tables), foreign keys, indexes, and unique constraints.

---

## 2. Seeded User Credentials (Role-Based Access Control)

The system includes preconfigured users representing each role for immediate testing:

| Role | Email | Password | Scope & Responsibilities |
|---|---|---|---|
| **Super Admin** | `admin@glade.com` | `password123` | Full system access, master data, governance, settings, user management |
| **Service Manager** | `manager@glade.com` | `password123` | Report approvals, stock consumption finalization, rejection, review |
| **Inventory Manager** | `inventory@glade.com` | `password123` | Parts master, stock balances, stock transfers, adjustments |
| **Service Technician** | `technician@glade.com` | `password123` | Field visits, multi-printer service report submissions |
| **Client / Viewer** | `client@glade.com` | `password123` | Isolated read-only access to their assigned company records |

> **Non-Self Approval Rule:** A user cannot approve their own submitted report. Service Managers and Super Admins can only approve reports submitted by other technicians or officers.

---

## 3. Master Data Management

Admins can configure:
1. **Companies:** Company Name, Unique Company Code, Contact Person, Phone, Email, Status.
2. **Locations & Depots:** Filtered by parent company. Every printer and location belongs strictly to a company.
3. **Printer Categories:** Laser Printer, Inkjet Printer, Multifunction Printer (MFP), Dot Matrix Printer, Label & Barcode Printer.
4. **Printer Models:** Brand, Model Name, Printer Category, Specifications, Notes.
5. **Printers Asset Master:** Printer Name, Company, Location, Model, Derived Category, Serial Number (unique), Hostname, IP Address, Asset ID, Installation Date, Status.
6. **Parts Categories:** Toner and Cartridge, Pickup and Feed Rollers, Fuser and Heating Components, Maintenance Kits, Electrical, Miscellaneous.
7. **Parts Master:** Part Name, SKU / Code, Category, Unit of Measurement, Brand, Reorder Level, Active Status.
8. **Service Work Catalog:** Predefined service activities (Cleaning, Testing & Diagnostics, Paper Jam Removal, Roller Inspection, Repair, Part Replacement, Preventive Maintenance).

---

## 4. Compatibility Matrix & Strict Governance

- **Two-tier compatibility:**
  - *Tier 1 (Category-level):* Broad approvals for general categories (e.g. Laser category).
  - *Tier 2 (Model-level override):* Explicitly allows or blocks parts for a specific printer model. **Model-level overrides strictly take precedence.**
- **Enforcement:** Only active, explicitly approved, compatible parts can be selected in a new service report. The backend re-validates compatibility on submission to prevent unauthorized API payloads.

---

## 5. Technician Multi-Printer Service Report Workflow

The service report form follows this exact sequence:
- **Step 1:** Select Company.
- **Step 2:** Select Technician / Field Engineer.
- **Step 3:** Select Location / Depot (dynamically filtered by company).
- **Step 4:** Add Printers (shows location printers; multi-printer support with duplicate entry prevention; search by serial, host, IP, asset, or name).
- **Step 5:** Display Printer Details (auto-loaded hardware specs; manual override allowed if permitted by admin).
- **Step 6:** Record Parts Used (separate section per printer; model-approved parts only; live stock display; quantity validation; "No Parts Used" toggle).
- **Step 7:** Record Service Details (work checklist, reported complaint, work performed, findings, recommendations, mandatory printer service history note, overall visit note).
- **Step 8:** Review & Submit (summary review, unique report number generation, atomic reservation).

---

## 6. Inventory Reservation & Stock Lifecycle

$$\text{Available Stock} = \text{On-Hand Stock} - \text{Reserved Stock}$$

1. **On Submission:**
   - Available stock is validated atomically using database row locks (`lockForUpdate()`).
   - Requested quantities are added to `reserved_quantity`.
   - `on_hand_quantity` remains untouched.
   - Pending quantities cannot be stolen by other service reports.
2. **On Approval:**
   - Approver permissions and non-self approval are verified.
   - Idempotency key check prevents duplicate deductions.
   - `on_hand_quantity` is decremented.
   - `reserved_quantity` is released.
   - Permanent audit log is written to `inventory_transactions`.
   - Permanent service history record is written to `printer_service_histories`.
   - Report status changes to `approved`.
3. **On Rejection or Cancellation:**
   - Reserved stock is released back to available status.
   - `on_hand_quantity` remains untouched.
   - Rejection reason is permanently logged.
4. **Stock Transfers & Adjustments:**
   - Central warehouse to technician trunk stock transfers.
   - Manual restock / PO receipts and damage write-offs with audit logs.

---

## 7. System Settings & Policies

Admins can configure settings in the **System Settings** view:
- `technician_self_service_enabled`: Toggles whether technicians can submit reports directly.
- `require_service_history_note`: Toggles whether printer-specific notes are mandatory.
- `allow_manual_serial_override`: Toggles whether serial number overrides are allowed during field visits.

---

## 8. Fine-Grained User & Employee Permission Management (অনুমতি নিয়ন্ত্রণ)

The system supports granular, per-user feature permissions. Admins can log in and assign exact operational permissions to each employee. When employees log in, their interface and API endpoints are strictly restricted to only what was granted.

### 1. How Admin Assigns Permissions:
1. Log in as Super Admin (`admin@glade.com` / `password123`).
2. Navigate to **User & Permissions** (ব্যবহারকারী ও অনুমতি) under *Management & Audit* in the sidebar.
3. The table lists all staff, their roles, company assignments, active permissions, and assignment mode (*Role Default* vs *Custom Assigned*).
4. Click **Grant Permissions** (অনুমতি দিন) next to any employee.
5. In the permission modal:
   - Use **Quick Presets** (*Field Technician*, *Service Approver*, *Inventory Manager*, *Grant All*, or *Clear All*) for rapid setup.
   - Or toggle individual checkboxes grouped across:
     - **Service Reports:** View (`service_reports.view`), Create/Submit (`service_reports.create`), Approve (`service_reports.approve`), Reject/Correction (`service_reports.reject`), Export/Print (`service_reports.export`).
     - **Printers & Models:** View (`printers.view`), Manage (`printers.manage`).
     - **Inventory & Spare Parts:** View Balances (`inventory.view`), Transfers & Adjustments (`inventory.transfer`), Manage Parts (`parts.manage`).
     - **Master Data:** Companies & Locations (`companies.manage`), Personnel (`personnel.manage`).
     - **Administration:** User Permissions (`permissions.manage`), System Settings (`settings.manage`).
6. Click **Save Permissions**. The changes are stored in the PostgreSQL `user_permissions` table and immediately enforced.

### 2. Employee Login & Restricted Access:
1. Any employee logs in via the Login modal or top-right profile dropdown.
2. The frontend dynamically filters the sidebar to **only display permitted modules**:
   - Technicians only see *Dashboard*, *Service Reports*, *New Service Visit*, and *Inventory Balances*. Admin modules (*User Permissions*, *Master Data*, *Settings*) are hidden.
   - If an employee tries to access an unpermitted view, a friendly **"Permission Restricted" (অনুমতি সীমাবদ্ধ)** screen blocks them and redirects them to the Dashboard.
   - Backend APIs reject unauthorized requests with HTTP `403 Forbidden`.
