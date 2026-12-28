# Glade PSMS — Printer Service Management System

A production-oriented, enterprise-grade Printer Service Management System (PSMS) built with **Next.js 16**, **Laravel 11 PHP REST API**, and **PostgreSQL 16**.

---

## Key Highlights

- **Multi-Printer Service Reports:** Single service visit records multiple printers serviced at once with separate parts, work items, and history logs per printer.
- **Strict Compatibility Matrix:** Two-tier compatibility governance where model-specific restrictions override broader category rules. Incompatible parts are barred on both frontend and backend.
- **Real Database & Atomic Inventory Lifecycle:**
  - $\text{Available Stock} = \text{On-Hand Stock} - \text{Reserved Stock}$
  - Submission reserves inventory using database row-level locking (`lockForUpdate()`).
  - Approval atomically consumes reserved stock, decrements on-hand quantities, updates printer history, and enforces non-self approval with idempotency keys.
  - Rejection or cancellation releases reservations without touching on-hand inventory.
- **Master Data Modules:** Companies, Locations & Depots (belong to company), Printer Categories, Printer Models, Printers (searchable by serial, host, IP, asset), Parts Categories, Parts Master, Stock Locations, Work Checklist Catalog.
- **Role-Based Access Control:** Super Admin, Service Manager, Inventory Manager, Technician, Viewer/Client (company-isolated).
- **Reports & Exports:** Streaming CSV, Excel (.xls), and printable HTML/PDF certification document.
- **Bilingual Interface:** English and Bengali (বাংলা) UI toggle with English as initial default.
- **Mobile-Ready REST API:** Ready for future Flutter Android application consumption.

---

## System Requirements

- **PHP:** 8.2+ with `pdo_pgsql` enabled
- **PostgreSQL:** 16+ running on `localhost:5432` (Database: `glade_psms`)
- **Composer:** 2.x
- **Node.js:** v20+ or v22+
- **NPM:** 10.x+

---

## Quick Start & Running Locally

### 1. Database Setup
Ensure PostgreSQL is running and create the database if not already created:
```sql
CREATE DATABASE glade_psms;
```

### 2. Backend Setup (Laravel 11)
```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force
php artisan serve --port=8000
```
Backend API will be running on `http://127.0.0.1:8000`.

### 3. Frontend Setup (Next.js 16)
```powershell
cd frontend
npm install
npm run dev -- -p 3000
```
Frontend Web Application will be live at `http://localhost:3000`.

---

## Default User Accounts

| Role | Email | Password |
|---|---|---|
| **Super Admin** | `admin@glade.com` | `password123` |
| **Service Manager** | `manager@glade.com` | `password123` |
| **Inventory Manager** | `inventory@glade.com` | `password123` |
| **Service Technician** | `technician@glade.com` | `password123` |
| **Client / Viewer** | `client@glade.com` | `password123` |

---

## Running Automated Tests

Run the test suite in the backend folder:
```powershell
cd backend
php artisan test --filter=PrinterServiceManagementTest
```
**Results:** `9 passed (32 assertions)` covering all inventory reservations, approvals, compatibility rules, duplicate prevention, and export formats.

---

## Production Deployment

Push to `main` in [gladmanagesoft](https://github.com/hrraju995-netizen/gladmanagesoft) to deploy GEMS to `https://gems.gladesystems.org`. The GEMS timer on `77.216.169.114` checks GitHub about every two minutes. The VPS builds the new revision before switching the live release.

The production environment, SQLite database and uploads are stored on the VPS. The deploy script takes a verified SQLite backup before running migrations. A failed activation restores the previous GEMS release and the backup made immediately before the migration.

Check a deployment on the VPS with `journalctl -u gems-psms-deploy.service -n 60 --no-pager`. The current commit is recorded in `/srv/gems/deployment/live-commit`. If a revision fails, the previous release stays active and the timer waits for a new commit. The installed deploy script is maintained separately from application releases so an application push cannot replace the host-side script.

## Documentation Files

- [ADMIN_GUIDE.md](ADMIN_GUIDE.md) covers master data and admin policies.
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) documents the REST API.
