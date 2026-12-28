import { 
  AuditLogEntry,
  Company, 
  DashboardStatsResponse,
  Employee, 
  GlobalSearchResponse,
  InventoryBalance, 
  InventoryTransaction, 
  Location, 
  Part, 
  PartCategory, 
  Printer, 
  PrinterCategory, 
  PrinterModel, 
  ReportAttachment,
  ServiceReport, 
  ServiceWorkCatalogItem, 
  StockLocation, 
  StockTransfer, 
  User,
  PermissionDefinition,
  UserWithPermissions
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

class ApiClient {
  private token: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('glade_psms_token');
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('glade_psms_token', token);
      } else {
        localStorage.removeItem('glade_psms_token');
      }
    }
  }

  getToken(): string | null {
    return this.token;
  }

  public async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string> || {}),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const message = errorData.message || (errorData.errors ? Object.values(errorData.errors).flat().join(', ') : 'An unexpected server error occurred.');
        throw new Error(message);
      }

      return await response.json();
    } catch (err: unknown) {
      const e = err as Error;
      console.error(`API Error [${endpoint}]:`, e);
      throw e;
    }
  }

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await this.request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.token);
    return res;
  }

  async getMe(): Promise<{ user: User }> {
    return this.request<{ user: User }>('/auth/me');
  }

  async logout(): Promise<void> {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } finally {
      this.setToken(null);
    }
  }

  async updateProfile(data: FormData | { name?: string; phone?: string; avatar?: string; password?: string }): Promise<{ message: string; user: User }> {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return this.request<{ message: string; user: User }>('/auth/profile', {
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  async createUser(data: FormData | Record<string, any>): Promise<{ message: string; user: User }> {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return this.request<{ message: string; user: User }>('/users', {
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  async updateUser(userId: number, data: FormData | Record<string, any>): Promise<{ message: string; user: User }> {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return this.request<{ message: string; user: User }>(`/users/${userId}`, {
      method: 'POST',
      body: isFormData ? data : JSON.stringify(data),
    });
  }

  async deleteUser(userId: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/users/${userId}`, {
      method: 'DELETE',
    });
  }

  async getUsers(): Promise<User[]> {
    return this.request<User[]>('/users');
  }

  // User Permissions Management
  async getAvailablePermissions(): Promise<Record<string, PermissionDefinition>> {
    return this.request<Record<string, PermissionDefinition>>('/permissions/available');
  }

  async getUsersWithPermissions(): Promise<UserWithPermissions[]> {
    return this.request<UserWithPermissions[]>('/users-permissions');
  }

  async updateUserPermissions(userId: number, permissions: string[]): Promise<{ message: string; user: { id: number; name: string; email: string; permissions: string[] } }> {
    return this.request(`/users/${userId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
  }

  // Dashboard & Global Search
  async getDashboardStats(): Promise<DashboardStatsResponse> {
    return this.request<DashboardStatsResponse>('/dashboard/stats');
  }

  async globalSearch(q: string): Promise<GlobalSearchResponse> {
    return this.request<GlobalSearchResponse>(`/search?q=${encodeURIComponent(q)}`);
  }

  // Master Data: Companies & Locations
  async getCompanies(status?: string): Promise<Company[]> {
    const q = status ? `?status=${status}` : '';
    return this.request<Company[]>(`/companies${q}`);
  }

  async createCompany(data: Partial<Company>): Promise<Company> {
    return this.request<Company>('/companies', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCompany(id: number, data: Partial<Company>): Promise<Company> {
    return this.request<Company>(`/companies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCompany(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/companies/${id}${q}`, {
      method: 'DELETE',
    });
  }

  async getLocations(companyId?: number): Promise<Location[]> {
    const q = companyId ? `?company_id=${companyId}` : '';
    return this.request<Location[]>(`/locations${q}`);
  }

  async createLocation(data: Partial<Location>): Promise<Location> {
    return this.request<Location>('/locations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLocation(id: number, data: Partial<Location>): Promise<Location> {
    return this.request<Location>(`/locations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteLocation(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/locations/${id}${q}`, {
      method: 'DELETE',
    });
  }

  // Master Data: Employees
  async getEmployees(activeOnly: boolean = false): Promise<Employee[]> {
    const q = activeOnly ? '?active_only=true' : '';
    return this.request<Employee[]>(`/employees${q}`);
  }

  async createEmployee(data: Partial<Employee>): Promise<Employee> {
    return this.request<Employee>('/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateEmployee(id: number, data: Partial<Employee> & { password?: string }): Promise<Employee> {
    return this.request<Employee>(`/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteEmployee(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/employees/${id}${q}`, {
      method: 'DELETE',
    });
  }

  async createTechnician(data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    avatar?: string;
    department?: string;
    role_title?: string;
    role_name?: string;
    company_id?: number | null;
    permissions?: string[];
  }): Promise<Employee> {
    return this.request<Employee>('/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Master Data: Printers, Models & Categories
  async getPrinterCategories(): Promise<PrinterCategory[]> {
    return this.request<PrinterCategory[]>('/printer-categories');
  }

  async createPrinterCategory(data: Partial<PrinterCategory>): Promise<PrinterCategory> {
    return this.request<PrinterCategory>('/printer-categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePrinterCategory(id: number, data: Partial<PrinterCategory>): Promise<PrinterCategory> {
    return this.request<PrinterCategory>(`/printer-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePrinterCategory(id: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/printer-categories/${id}`, {
      method: 'DELETE',
    });
  }

  async getPrinterModels(categoryId?: number): Promise<PrinterModel[]> {
    const q = categoryId ? `?printer_category_id=${categoryId}` : '';
    return this.request<PrinterModel[]>(`/printer-models${q}`);
  }

  async createPrinterModel(data: Partial<PrinterModel>): Promise<PrinterModel> {
    return this.request<PrinterModel>('/printer-models', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePrinterModel(id: number, data: Partial<PrinterModel>): Promise<PrinterModel> {
    return this.request<PrinterModel>(`/printer-models/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePrinterModel(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/printer-models/${id}${q}`, {
      method: 'DELETE',
    });
  }

  async getPrinters(params: { company_id?: number; location_id?: number; search?: string } = {}): Promise<Printer[]> {
    const searchParams = new URLSearchParams();
    if (params.company_id) searchParams.append('company_id', params.company_id.toString());
    if (params.location_id) searchParams.append('location_id', params.location_id.toString());
    if (params.search) searchParams.append('search', params.search);
    const q = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<Printer[]>(`/printers${q}`);
  }

  async createPrinter(data: Partial<Printer>): Promise<Printer> {
    return this.request<Printer>('/printers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePrinter(id: number, data: Partial<Printer>): Promise<Printer> {
    return this.request<Printer>(`/printers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePrinter(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/printers/${id}${q}`, {
      method: 'DELETE',
    });
  }

  async getPrinterCompatibleParts(printerId: number, partCategoryId?: number, stockLocationId?: number): Promise<Part[]> {
    const searchParams = new URLSearchParams();
    if (partCategoryId) searchParams.append('part_category_id', partCategoryId.toString());
    if (stockLocationId) searchParams.append('stock_location_id', stockLocationId.toString());
    const q = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<Part[]>(`/printers/${printerId}/compatible-parts${q}`);
  }

  async getPrinterHistory(printerId: number): Promise<any[]> {
    return this.request<any[]>(`/printers/${printerId}/history`);
  }

  // Parts Master & Categories
  async getPartCategories(): Promise<PartCategory[]> {
    return this.request<PartCategory[]>('/part-categories');
  }

  async createPartCategory(data: Partial<PartCategory>): Promise<PartCategory> {
    return this.request<PartCategory>('/part-categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePartCategory(id: number, data: Partial<PartCategory>): Promise<PartCategory> {
    return this.request<PartCategory>(`/part-categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePartCategory(id: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/part-categories/${id}`, {
      method: 'DELETE',
    });
  }

  async getParts(categoryId?: number, lowStockOnly?: boolean): Promise<Part[]> {
    const searchParams = new URLSearchParams();
    if (categoryId) searchParams.append('part_category_id', categoryId.toString());
    if (lowStockOnly) searchParams.append('low_stock_only', 'true');
    const q = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<Part[]>(`/parts${q}`);
  }

  async createPart(data: Partial<Part>): Promise<Part> {
    return this.request<Part>('/parts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePart(id: number, data: Partial<Part>): Promise<Part> {
    return this.request<Part>(`/parts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePart(id: number, force: boolean = false): Promise<{ message: string }> {
    const q = force ? '?force=true' : '';
    return this.request<{ message: string }>(`/parts/${id}${q}`, {
      method: 'DELETE',
    });
  }

  // Compatibility Matrix
  async getCategoryCompatibilities(): Promise<any[]> {
    return this.request<any[]>('/compatibilities/categories');
  }

  async createCategoryCompatibility(printerCategoryId: number, partId: number, notes?: string): Promise<any> {
    return this.request<any>('/compatibilities/categories', {
      method: 'POST',
      body: JSON.stringify({ printer_category_id: printerCategoryId, part_id: partId, notes }),
    });
  }

  async deleteCategoryCompatibility(id: number): Promise<any> {
    return this.request<any>(`/compatibilities/categories/${id}`, { method: 'DELETE' });
  }

  async getModelCompatibilities(): Promise<any[]> {
    return this.request<any[]>('/compatibilities/models');
  }

  async createModelCompatibility(printerModelId: number, partId: number, isAllowed: boolean, notes?: string): Promise<any> {
    return this.request<any>('/compatibilities/models', {
      method: 'POST',
      body: JSON.stringify({ printer_model_id: printerModelId, part_id: partId, is_allowed: isAllowed, notes }),
    });
  }

  async deleteModelCompatibility(id: number): Promise<any> {
    return this.request<any>(`/compatibilities/models/${id}`, { method: 'DELETE' });
  }

  // Service Work Catalog
  async getServiceWorkCatalog(): Promise<ServiceWorkCatalogItem[]> {
    return this.request<ServiceWorkCatalogItem[]>('/service-work-catalog');
  }

  async createServiceWorkItem(data: Partial<ServiceWorkCatalogItem>): Promise<ServiceWorkCatalogItem> {
    return this.request<ServiceWorkCatalogItem>('/service-work-catalog', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateServiceWorkItem(id: number, data: Partial<ServiceWorkCatalogItem>): Promise<ServiceWorkCatalogItem> {
    return this.request<ServiceWorkCatalogItem>(`/service-work-catalog/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteServiceWorkItem(id: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/service-work-catalog/${id}`, {
      method: 'DELETE',
    });
  }

  // Stock Locations & Inventory
  async getStockLocations(): Promise<StockLocation[]> {
    return this.request<StockLocation[]>('/stock-locations');
  }

  async createStockLocation(data: Partial<StockLocation>): Promise<StockLocation> {
    return this.request<StockLocation>('/stock-locations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateStockLocation(id: number, data: Partial<StockLocation>): Promise<StockLocation> {
    return this.request<StockLocation>(`/stock-locations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteStockLocation(id: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/stock-locations/${id}`, {
      method: 'DELETE',
    });
  }

  async getInventoryBalances(stockLocationId?: number): Promise<InventoryBalance[]> {
    const q = stockLocationId ? `?stock_location_id=${stockLocationId}` : '';
    return this.request<InventoryBalance[]>(`/inventory/balances${q}`);
  }

  async getStockTransfers(): Promise<{ data: StockTransfer[] }> {
    return this.request<{ data: StockTransfer[] }>('/inventory/transfers');
  }

  async createStockTransfer(data: { from_location_id: number; to_location_id: number; part_id: number; quantity: number; notes?: string }): Promise<StockTransfer> {
    return this.request<StockTransfer>('/inventory/transfers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async createBatchTransfer(data: { from_location_id: number; to_location_id: number; items: { part_id: number; quantity: number }[]; notes?: string }): Promise<{ message: string; transfers: StockTransfer[] }> {
    return this.request<{ message: string; transfers: StockTransfer[] }>('/inventory/batch-transfer', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async adjustStock(data: { stock_location_id: number; part_id: number; new_on_hand: number; reason: string; notes?: string }): Promise<any> {
    return this.request<any>('/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getInventoryTransactions(): Promise<{ data: InventoryTransaction[] }> {
    return this.request<{ data: InventoryTransaction[] }>('/inventory/transactions');
  }

  // Service Reports
  async getServiceReports(filters: Record<string, any> = {}): Promise<{ data: ServiceReport[]; total: number; current_page: number; last_page: number; per_page: number }> {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val.toString());
      }
    });
    const q = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<{ data: ServiceReport[]; total: number; current_page: number; last_page: number; per_page: number }>(`/service-reports${q}`);
  }

  async getServiceReport(id: number): Promise<ServiceReport> {
    return this.request<ServiceReport>(`/service-reports/${id}`);
  }

  async submitServiceReport(data: any): Promise<ServiceReport> {
    return this.request<ServiceReport>('/service-reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateServiceReport(id: number, data: any): Promise<ServiceReport> {
    return this.request<ServiceReport>(`/service-reports/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async uploadReportAttachment(reportId: number, file: File): Promise<ReportAttachment> {
    const formData = new FormData();
    formData.append('file', file);
    return this.request<ReportAttachment>(`/service-reports/${reportId}/attachments`, {
      method: 'POST',
      body: formData,
    });
  }

  async deleteReportAttachment(reportId: number, attachmentId: number): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/service-reports/${reportId}/attachments/${attachmentId}`, {
      method: 'DELETE',
    });
  }

  async createServiceReport(data: any): Promise<ServiceReport> {
    return this.submitServiceReport(data);
  }

  async approveServiceReport(id: number): Promise<{ message: string; report: ServiceReport }> {
    return this.request<{ message: string; report: ServiceReport }>(`/service-reports/${id}/approve`, {
      method: 'POST',
    });
  }

  async rejectServiceReport(id: number, reason: string): Promise<{ message: string; report: ServiceReport }> {
    return this.request<{ message: string; report: ServiceReport }>(`/service-reports/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  async requestCorrection(id: number, notes: string): Promise<{ message: string; report: ServiceReport }> {
    return this.request<{ message: string; report: ServiceReport }>(`/service-reports/${id}/correction`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  getPrintableUrl(id: number): string {
    return `${API_BASE_URL}/service-reports/${id}/printable`;
  }

  getExportCsvUrl(filters: Record<string, any> = {}): string {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val.toString());
      }
    });
    return `${API_BASE_URL}/service-reports/export/csv?${searchParams.toString()}`;
  }

  getExportExcelUrl(filters: Record<string, any> = {}): string {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val.toString());
      }
    });
    return `${API_BASE_URL}/service-reports/export/excel?${searchParams.toString()}`;
  }

  private async fetchAuthedBlob(endpoint: string): Promise<Blob> {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${API_BASE_URL}${endpoint}`, { headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Download failed.');
    }
    return res.blob();
  }

  async downloadCsv(filters: Record<string, any> = {}): Promise<void> {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') searchParams.append(key, val.toString());
    });
    const blob = await this.fetchAuthedBlob(`/service-reports/export/csv?${searchParams.toString()}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `service_reports_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async downloadExcel(filters: Record<string, any> = {}): Promise<void> {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') searchParams.append(key, val.toString());
    });
    const blob = await this.fetchAuthedBlob(`/service-reports/export/excel?${searchParams.toString()}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `service_reports_${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async openPrintableReport(id: number): Promise<void> {
    const blob = await this.fetchAuthedBlob(`/service-reports/${id}/printable`);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // Audit Logs
  async getAuditLogs(filters: Record<string, any> = {}): Promise<{ data: AuditLogEntry[]; total: number; current_page: number; last_page: number }> {
    const searchParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') searchParams.append(key, val.toString());
    });
    const q = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request(`/audit-logs${q}`);
  }

  // System Settings
  async getSettings(): Promise<Record<string, any>> {
    return this.request<Record<string, any>>('/settings');
  }

  async updateSettings(settings: Record<string, any>): Promise<any> {
    return this.request<any>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    });
  }
}

export const api = new ApiClient();
