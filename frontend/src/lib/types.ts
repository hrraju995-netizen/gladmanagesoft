export type RoleName = 'super_admin' | 'service_manager' | 'inventory_manager' | 'technician' | 'viewer';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  role?: RoleName;
  role_display?: string;
  company_id?: number | null;
  company_name?: string | null;
  employee_id?: number | null;
  is_super_admin?: boolean;
  permissions?: string[];
  can_approve?: boolean;
  can_submit?: boolean;
  can_manage_inventory?: boolean;
}

export interface PermissionDefinition {
  category: string;
  category_bn: string;
  label: string;
  label_bn: string;
  description: string;
  description_bn: string;
}

export interface UserWithPermissions {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  role?: RoleName;
  role_display?: string;
  company_id?: number | null;
  company_name?: string | null;
  employee_designation?: string | null;
  employee_phone?: string | null;
  is_active: boolean;
  is_super_admin: boolean;
  permissions: string[];
  has_custom_permissions: boolean;
}

export interface Company {
  id: number;
  name: string;
  code: string;
  address?: string | null;
  contact_person?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  status: 'active' | 'inactive';
  locations_count?: number;
  printers_count?: number;
  employees_count?: number;
  locations?: Location[];
}

export interface Location {
  id: number;
  company_id: number;
  name: string;
  code: string;
  address?: string | null;
  description?: string | null;
  status: 'active' | 'inactive';
  company?: Company;
  printers_count?: number;
}

export interface Employee {
  id: number;
  company_id?: number | null;
  user_id?: number | null;
  name: string;
  employee_id: string;
  department?: string | null;
  phone?: string | null;
  role_title: string;
  active_status: boolean;
  company?: Company;
  user?: User;
}

export interface PrinterCategory {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  status: 'active' | 'inactive';
  models_count?: number;
}

export interface PrinterModel {
  id: number;
  brand: string;
  model_name: string;
  printer_category_id: number;
  specifications?: string | null;
  notes?: string | null;
  status: 'active' | 'inactive';
  category?: PrinterCategory;
  printers_count?: number;
}

export interface Printer {
  id: number;
  name: string;
  company_id: number;
  location_id: number;
  printer_model_id: number;
  serial_number: string;
  hostname?: string | null;
  ip_address?: string | null;
  asset_id?: string | null;
  installation_date?: string | null;
  status: 'active' | 'maintenance' | 'decommissioned';
  notes?: string | null;
  category_name?: string | null;
  company?: Company;
  location?: Location;
  model?: PrinterModel;
}

export interface PartCategory {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  status: 'active' | 'inactive';
  parts_count?: number;
}

export interface Part {
  id: number;
  part_name: string;
  part_code: string;
  part_category_id: number;
  unit_of_measurement: string;
  brand?: string | null;
  description?: string | null;
  reorder_level: number;
  status: 'active' | 'inactive';
  category?: PartCategory;
  total_on_hand?: number;
  total_reserved?: number;
  total_available?: number;
  is_low_stock?: boolean;
  available_stock?: number;
  on_hand_stock?: number;
  reserved_stock?: number;
}

export interface StockLocation {
  id: number;
  name: string;
  code: string;
  type: 'central_warehouse' | 'technician_trunk' | 'depot';
  employee_id?: number | null;
  company_id?: number | null;
  status: 'active' | 'inactive';
  employee?: Employee;
  company?: Company;
  balances_count?: number;
}

export interface InventoryBalance {
  id: number;
  stock_location_id: number;
  part_id: number;
  on_hand_quantity: number;
  reserved_quantity: number;
  available_quantity?: number;
  is_low_stock?: boolean;
  part?: Part;
  stockLocation?: StockLocation;
  stock_location?: StockLocation;
}

export interface InventoryTransaction {
  id: number;
  transaction_type: 'purchase_in' | 'service_consumed' | 'stock_transfer' | 'stock_return' | 'damaged_waste' | 'adjustment';
  stock_location_id: number;
  part_id: number;
  quantity: number;
  on_hand_before: number;
  on_hand_after: number;
  reserved_before: number;
  reserved_after: number;
  reference_type?: string | null;
  reference_id?: number | null;
  notes?: string | null;
  created_at: string;
  part?: Part;
  stockLocation?: StockLocation;
  stock_location?: StockLocation;
  user?: User;
}

export interface StockTransfer {
  id: number;
  transfer_number: string;
  from_location_id: number;
  to_location_id: number;
  part_id: number;
  quantity: number;
  status: 'pending' | 'completed' | 'cancelled';
  notes?: string | null;
  created_at: string;
  fromLocation?: StockLocation;
  toLocation?: StockLocation;
  from_location?: StockLocation;
  to_location?: StockLocation;
  part?: Part;
  transferredByUser?: User;
  transferred_by_user?: User;
}

export interface ServiceWorkCatalogItem {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  category: string;
  sort_order: number;
  status: 'active' | 'inactive';
}

export interface ServiceReportPartItem {
  id?: number;
  part_id: number;
  stock_location_id?: number;
  quantity: number;
  status?: string;
  part?: Part;
  stock_location?: StockLocation;
}

export interface ServiceReportPrinterEntry {
  id?: number;
  printer_id: number;
  serial_number_override?: string | null;
  hostname_override?: string | null;
  problem_complaint?: string | null;
  work_performed_details?: string | null;
  findings_test_results?: string | null;
  recommendations?: string | null;
  service_history_note: string;
  work_catalog_ids?: number[];
  parts?: ServiceReportPartItem[];
  printer?: Printer;
  work_items?: { id: number; service_work_catalog_id: number; work_catalog?: ServiceWorkCatalogItem }[];
}

export interface ReportAttachment {
  id: number;
  service_report_id: number;
  file_name: string;
  file_path: string;
  mime_type?: string | null;
  file_size: number;
  uploaded_by?: number | null;
  created_at?: string;
  uploader?: User;
}

export interface AuditLogEntry {
  id: number;
  user_id?: number | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  old_values?: Record<string, any> | null;
  new_values?: Record<string, any> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
  user?: User | null;
}

export interface ServiceReport {
  id: number;
  report_number: string;
  company_id: number;
  employee_id: number;
  location_id: number;
  service_date: string;
  start_time?: string | null;
  status: 'draft' | 'submitted' | 'correction_required' | 'approved' | 'rejected' | 'cancelled';
  overall_visit_note?: string | null;
  submitted_by?: number | null;
  submitted_at?: string | null;
  approved_by?: number | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  correction_notes?: string | null;
  created_at: string;
  company?: Company;
  location?: Location;
  employee?: Employee;
  submitter?: User;
  approver?: User;
  report_printers?: ServiceReportPrinterEntry[];
  reportPrinters?: ServiceReportPrinterEntry[];
  attachments?: ReportAttachment[];
}

export interface DashboardMetrics {
  total_companies: number;
  total_printers: number;
  total_employees: number;
  reports_pending_approval: number;
  reports_completed: number;
  low_stock_parts: number;
  total_on_hand_stock: number;
  total_reserved_stock: number;
  total_available_stock: number;
}

export interface LowStockItem {
  id: number;
  part_name: string;
  part_code: string;
  on_hand?: number;
  available: number;
  warehouse_on_hand?: number;
  reorder_level: number;
  unit: string;
}

export interface TechnicianLeaderboardItem {
  id: number;
  name: string;
  employee_id: string;
  role_title: string;
  approved_count: number;
  pending_count: number;
}

export interface GlobalSearchResponse {
  printers: (Printer & { company?: { id: number; name: string }; location?: { id: number; name: string } })[];
  reports: { id: number; report_number: string; status: string; service_date: string; company?: { id: number; name: string }; employee?: { id: number; name: string } }[];
  parts: { id: number; part_name: string; part_code: string; unit_of_measurement: string; reorder_level: number }[];
  companies: { id: number; name: string; code: string; contact_person?: string | null }[];
  employees: { id: number; name: string; employee_id: string; role_title: string; phone?: string | null }[];
}

export interface DashboardStatsResponse {
  metrics: DashboardMetrics;
  correction_count?: number;
  central_warehouse_id?: number | null;
  fleet_health?: { active: number; maintenance: number; decommissioned: number };
  status_breakdown?: Record<string, number>;
  monthly_reports?: { label: string; year: string; total: number; approved: number }[];
  low_stock_list?: LowStockItem[];
  top_parts_used?: { part_id: number; part_name: string; part_code: string; unit: string; total_used: number }[];
  technician_leaderboard?: TechnicianLeaderboardItem[];
  pending_reports?: ServiceReport[];
  recent_reports: ServiceReport[];
  recent_transactions: InventoryTransaction[];
}
