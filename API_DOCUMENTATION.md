# Glade PSMS — REST API Specification

This RESTful API is designed for web clients, integrations, and mobile applications (e.g., Flutter Android / iOS).

- **Base URL:** `http://localhost:8000/api`
- **Authentication:** Bearer token via Laravel Sanctum (`Authorization: Bearer <token>`)
- **Content-Type:** `application/json`

---

## 1. Authentication Endpoints

### `POST /auth/login`
Authenticate user with email and password.
- **Request Body:**
  ```json
  {
    "email": "technician@glade.com",
    "password": "password123"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "token": "1|bS9n9MCH...",
    "user": {
      "id": 4,
      "name": "Rafiqul Islam",
      "email": "technician@glade.com",
      "role": "technician",
      "role_display": "Service Technician",
      "can_approve": false,
      "can_submit": true
    }
  }
  ```

### `GET /auth/me`
Fetch currently authenticated user profile and permissions.

### `POST /auth/logout`
Revoke current access token.

---

## 2. Dashboard Endpoints

### `GET /dashboard/stats`
Returns operational metrics, real-time stock state, recent reports, and recent transactions.

---

## 3. Master Data Endpoints

### `GET /companies` & `POST /companies`
- Filter by `?status=active` or `?search=term`.
- Supports full CRUD (`GET /companies/{id}`, `PUT /companies/{id}`, `DELETE /companies/{id}`).

### `GET /locations` & `POST /locations`
- Filter by `?company_id={id}`.

### `GET /employees` & `POST /employees`
- Filter by `?active_only=true`.

### `GET /printer-categories` & `POST /printer-categories`

### `GET /printer-models` & `POST /printer-models`
- `GET /printer-models/{id}/compatible-parts`: Returns approved parts for the model.

### `GET /printers` & `POST /printers`
- Query parameters: `?company_id={id}`, `?location_id={id}`, `?search={term}`.
- Searches by `name`, `serial_number`, `hostname`, `ip_address`, or `asset_id`.
- `GET /printers/{id}/compatible-parts`: Returns model-approved parts with available stock.
- `GET /printers/{id}/history`: Returns historical service timeline logs.

### `GET /parts` & `POST /parts`
- Query parameters: `?part_category_id={id}`, `?low_stock_only=true`, `?search={term}`.

---

## 4. Compatibility Governance Endpoints

### `GET /compatibilities/models` & `POST /compatibilities/models`
- Set explicit model-level override rule:
  ```json
  {
    "printer_model_id": 1,
    "part_id": 4,
    "is_allowed": true,
    "notes": "OEM Approved"
  }
  ```

### `GET /compatibilities/categories` & `POST /compatibilities/categories`

---

## 5. Inventory & Stock Endpoints

### `GET /inventory/balances`
- Query parameter: `?stock_location_id={id}`.
- Returns `on_hand_quantity`, `reserved_quantity`, `available_quantity`.

### `POST /inventory/transfers`
- Execute stock transfer between locations:
  ```json
  {
    "from_location_id": 1,
    "to_location_id": 2,
    "part_id": 1,
    "quantity": 3,
    "notes": "Van replenishment"
  }
  ```

### `POST /inventory/adjust`
- Manual stock adjustment / restock:
  ```json
  {
    "stock_location_id": 1,
    "part_id": 1,
    "new_on_hand": 30,
    "reason": "purchase_in",
    "notes": "PO 8812 Restock"
  }
  ```

### `GET /inventory/transactions`
- Returns permanent transaction ledger with `on_hand_before`, `on_hand_after`, `reserved_before`, `reserved_after`.

---

## 6. Service Reports Endpoints

### `GET /service-reports`
- Filter by `?status=`, `?company_id=`, `?location_id=`, `?employee_id=`, `?date_from=`, `?date_to=`, `?search=`.

### `POST /service-reports` (Multi-Printer Submission)
- Payload:
  ```json
  {
    "company_id": 1,
    "employee_id": 1,
    "location_id": 1,
    "service_date": "2026-10-26",
    "overall_visit_note": "Quarterly inspection visit",
    "printers": [
      {
        "printer_id": 1,
        "serial_number_override": null,
        "problem_complaint": "Paper feed error in tray 2",
        "work_performed_details": "Replaced pickup rollers and cleaned sensor",
        "findings_test_results": "Feed test 50 sheets passed",
        "recommendations": "Use 80gsm paper",
        "service_history_note": "Replaced tray 2 roller kit. Operational.",
        "work_catalog_ids": [1, 2, 4],
        "parts": [
          {
            "part_id": 2,
            "quantity": 1,
            "stock_location_id": 1
          }
        ]
      }
    ]
  }
  ```
- **Response (201 Created):**
  Returns created report with unique `report_number` (e.g. `SR-202610-00001`), status `submitted`, and atomic inventory reservation.

### `POST /service-reports/{id}/approve`
- Verifies approver authority and non-self approval rule.
- Atomically consumes reserved quantities and logs audit transactions.

### `POST /service-reports/{id}/reject`
- Body: `{"reason": "Incomplete testing notes"}`.
- Releases reserved quantities without modifying on-hand stock.

### `POST /service-reports/{id}/correction`
- Body: `{"notes": "Please verify roller batch number"}`.

### `GET /service-reports/export/csv`
- Downloads streaming CSV report formatted for Excel.

### `GET /service-reports/export/excel`
- Downloads formatted XML Spreadsheet (.xls).

### `GET /service-reports/{id}/printable`
- Returns printable HTML document with header, printer breakdowns, and signature blocks.
