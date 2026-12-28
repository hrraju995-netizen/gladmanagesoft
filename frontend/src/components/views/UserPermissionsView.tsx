'use client';

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Key, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Edit3, 
  AlertCircle, 
  Sparkles, 
  Check, 
  RefreshCw,
  Building2,
  Phone,
  FileText,
  Printer,
  Boxes,
  Database,
  Sliders,
  Settings,
  X,
  Info,
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Camera,
  AlertTriangle,
  UserPlus,
  Lock,
  Mail,
  User as UserIcon,
  Loader2
} from 'lucide-react';
import { api } from '@/lib/api';
import { User, UserWithPermissions, PermissionDefinition, RoleName, Company } from '@/lib/types';
import { Language, translations } from '@/lib/i18n';

interface UserPermissionsViewProps {
  lang: Language;
  currentUser: User | null;
  onUserPermissionsUpdated?: (updatedUser: User) => void;
}

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
];

export const UserPermissionsView: React.FC<UserPermissionsViewProps> = ({
  lang,
  currentUser,
  onUserPermissionsUpdated,
}) => {
  const [users, setUsers] = useState<UserWithPermissions[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [availablePermissions, setAvailablePermissions] = useState<Record<string, PermissionDefinition>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Edit User Modal State
  const [selectedUser, setSelectedUser] = useState<UserWithPermissions | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    role_name: 'technician' as RoleName,
    role_title: '',
    company_id: '',
    avatar: '',
    password: '',
    is_active: true,
  });
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [showEditPassword, setShowEditPassword] = useState<boolean>(false);
  const [editActiveTab, setEditActiveTab] = useState<'profile' | 'permissions'>('profile');

  // Create User Modal State
  const [createUserModal, setCreateUserModal] = useState<boolean>(false);
  const [showCreatePassword, setShowCreatePassword] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role_name: 'technician' as RoleName,
    role_title: 'Field Service Technician',
    company_id: '',
    avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150&auto=format&fit=crop&q=80',
    permissions: [
      'service_reports.view',
      'service_reports.create',
      'service_reports.export',
      'printers.view',
      'inventory.view',
    ] as string[],
  });

  // Delete User State
  const [userToDelete, setUserToDelete] = useState<UserWithPermissions | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const t = translations[lang];

  const loadData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [usersData, permsData, compsData] = await Promise.all([
        api.getUsersWithPermissions(),
        api.getAvailablePermissions(),
        api.getCompanies().catch(() => []),
      ]);
      setUsers(usersData);
      setAvailablePermissions(permsData);
      setCompanies(compsData);
    } catch (err: unknown) {
      const e = err as Error;
      setErrorMessage(e.message || 'Failed to load user permissions data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenEditModal = (user: UserWithPermissions) => {
    setSelectedUser(user);
    setEditForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.employee_phone || '',
      role_name: (user.role as RoleName) || 'technician',
      role_title: user.employee_designation || '',
      company_id: user.company_id ? user.company_id.toString() : '',
      avatar: user.avatar || '',
      password: '',
      is_active: user.is_active,
    });
    setSelectedPerms([...(user.permissions || [])]);
    setEditActiveTab('profile');
    setShowEditPassword(false);
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  const handleTogglePermission = (permKey: string) => {
    setSelectedPerms(prev => {
      if (prev.includes(permKey)) {
        return prev.filter(p => p !== permKey);
      } else {
        return [...prev, permKey];
      }
    });
  };

  const handleApplyPreset = (preset: 'all' | 'technician' | 'approver' | 'inventory' | 'viewer' | 'none') => {
    if (preset === 'all') {
      setSelectedPerms(Object.keys(availablePermissions));
    } else if (preset === 'technician') {
      setSelectedPerms([
        'service_reports.view',
        'service_reports.create',
        'service_reports.export',
        'printers.view',
        'inventory.view',
      ]);
    } else if (preset === 'approver') {
      setSelectedPerms([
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
      ]);
    } else if (preset === 'inventory') {
      setSelectedPerms([
        'service_reports.view',
        'printers.view',
        'inventory.view',
        'inventory.transfer',
        'parts.manage',
      ]);
    } else if (preset === 'viewer') {
      setSelectedPerms([
        'service_reports.view',
        'service_reports.export',
        'printers.view',
        'inventory.view',
      ]);
    } else {
      setSelectedPerms([]);
    }
  };

  const handleRoleChangeForCreate = (newRole: RoleName) => {
    let defaultTitle = 'Staff Member';
    let defaultPerms: string[] = ['service_reports.view', 'printers.view'];

    if (newRole === 'technician') {
      defaultTitle = 'Field Service Technician';
      defaultPerms = ['service_reports.view', 'service_reports.create', 'service_reports.export', 'printers.view', 'inventory.view'];
    } else if (newRole === 'service_manager') {
      defaultTitle = 'Service Operations Manager';
      defaultPerms = ['service_reports.view', 'service_reports.create', 'service_reports.approve', 'service_reports.reject', 'service_reports.export', 'printers.view', 'printers.manage', 'inventory.view', 'parts.manage', 'companies.manage', 'personnel.manage'];
    } else if (newRole === 'inventory_manager') {
      defaultTitle = 'Warehouse & Inventory Manager';
      defaultPerms = ['service_reports.view', 'printers.view', 'inventory.view', 'inventory.transfer', 'parts.manage'];
    } else if (newRole === 'super_admin') {
      defaultTitle = 'System Administrator';
      defaultPerms = Object.keys(availablePermissions);
    } else if (newRole === 'viewer') {
      defaultTitle = 'Corporate Client Representative';
      defaultPerms = ['service_reports.view', 'service_reports.export', 'printers.view', 'inventory.view'];
    }

    setCreateForm(prev => ({
      ...prev,
      role_name: newRole,
      role_title: defaultTitle,
      permissions: defaultPerms,
    }));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.email || !createForm.password) {
      setErrorMessage(lang === 'bn' ? 'লগইন ইমেইল এবং পাসওয়ার্ড প্রদান করুন।' : 'Please provide email and password');
      return;
    }
    setSaving(true);
    setErrorMessage(null);
    try {
      await api.createUser({
        name: createForm.name,
        email: createForm.email,
        password: createForm.password,
        phone: createForm.phone,
        role_name: createForm.role_name,
        role_title: createForm.role_title,
        company_id: createForm.company_id ? Number(createForm.company_id) : null,
        avatar: createForm.avatar || undefined,
        permissions: createForm.permissions,
      });

      setCreateUserModal(false);
      setCreateForm({
        name: '',
        email: '',
        password: '',
        phone: '',
        role_name: 'technician',
        role_title: 'Field Service Technician',
        company_id: '',
        avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150&auto=format&fit=crop&q=80',
        permissions: [
          'service_reports.view',
          'service_reports.create',
          'service_reports.export',
          'printers.view',
          'inventory.view',
        ],
      });
      setSuccessMessage(lang === 'bn' ? 'ব্যবহারকারী সফলভাবে তৈরি হয়েছে!' : 'User account successfully created!');
      await loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setErrorMessage(e.message || 'Failed to create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setErrorMessage(null);

    try {
      const updatePayload: Record<string, any> = {
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        role_name: editForm.role_name,
        role_title: editForm.role_title,
        company_id: editForm.company_id ? Number(editForm.company_id) : null,
        avatar: editForm.avatar,
        is_active: editForm.is_active,
        permissions: selectedPerms,
      };

      if (editForm.password) {
        updatePayload.password = editForm.password;
      }

      const res = await api.updateUser(selectedUser.id, updatePayload);
      setSuccessMessage(lang === 'bn' ? 'ব্যবহারকারীর তথ্য ও অনুমতি সংরক্ষিত হয়েছে!' : 'User updated successfully!');

      await loadData();

      // If current logged-in user was modified, update parent state
      if (currentUser && currentUser.id === selectedUser.id && onUserPermissionsUpdated) {
        onUserPermissionsUpdated({
          ...currentUser,
          ...res.user,
        });
      }

      setTimeout(() => {
        setSelectedUser(null);
      }, 700);
    } catch (err: unknown) {
      const e = err as Error;
      setErrorMessage(e.message || 'Failed to update user.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    setErrorMessage(null);
    try {
      const res = await api.deleteUser(userToDelete.id);
      setSuccessMessage(res.message || (lang === 'bn' ? 'ব্যবহারকারী ডিলিট সম্পন্ন হয়েছে।' : 'User deleted successfully.'));
      setUserToDelete(null);
      await loadData();
    } catch (err: unknown) {
      const e = err as Error;
      setDeleteError(e.message || 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q) ||
      u.employee_designation?.toLowerCase().includes(q) ||
      u.employee_phone?.toLowerCase().includes(q)
    );
  });

  const categories = Object.entries(availablePermissions).reduce((acc, [key, perm]) => {
    const cat = lang === 'bn' ? perm.category_bn : perm.category;
    if (!acc[cat]) {
      acc[cat] = [];
    }
    acc[cat].push({ key, ...perm });
    return acc;
  }, {} as Record<string, (PermissionDefinition & { key: string })[]>);

  return (
    <div className="space-y-6">
      {/* Top Banner Card */}
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{lang === 'bn' ? 'ইউজার ও টেকনিশিয়ান ম্যানেজমেন্ট' : 'User & Technician Management'}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  Admin Control
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn' 
                  ? 'অ্যাডমিন নতুন ইউজার বা টেকনিশিয়ান তৈরি, এডিট, ছবি নির্ধারণ ও একাউন্ট ডিলিট করতে পারেন।'
                  : 'Full control to create, edit, assign avatars, manage access permissions, or delete users and field technicians.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setCreateUserModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all hover:scale-102 active:scale-98"
            >
              <UserPlus className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন ইউজার / টেকনিশিয়ান' : 'Add User / Technician'}</span>
            </button>

            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Global Alert Messages */}
        {successMessage && (
          <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-semibold rounded-xl flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600" />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-red-600 hover:text-red-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Metric Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {lang === 'bn' ? 'মোট ব্যবহারকারী' : 'Total Accounts'}
            </div>
            <div className="text-2xl font-black text-slate-900 mt-1">{users.length}</div>
          </div>
          <div className="bg-purple-50/60 p-4 rounded-xl border border-purple-200/80">
            <div className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">
              {lang === 'bn' ? 'সিস্টেম অ্যাডমিন' : 'Super Admins'}
            </div>
            <div className="text-2xl font-black text-purple-900 mt-1">
              {users.filter(u => u.is_super_admin).length}
            </div>
          </div>
          <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/80">
            <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
              {lang === 'bn' ? 'ফিল্ড টেকনিশিয়ান' : 'Technicians'}
            </div>
            <div className="text-2xl font-black text-amber-900 mt-1">
              {users.filter(u => u.role === 'technician').length}
            </div>
          </div>
          <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200/80">
            <div className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">
              {lang === 'bn' ? 'সক্রিয় অ্যাকাউন্ট' : 'Active Accounts'}
            </div>
            <div className="text-2xl font-black text-blue-900 mt-1">
              {users.filter(u => u.is_active).length}
            </div>
          </div>
        </div>
      </div>

      {/* Search and Table Card */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'নাম, ইমেইল বা রোল দিয়ে খুঁজুন...' : 'Search by name, email, role...'}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="text-xs text-slate-500">
            {lang === 'bn' 
              ? `${filteredUsers.length} জন কর্মী প্রদর্শিত`
              : `Showing ${filteredUsers.length} accounts`}
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-600 font-bold">
                <th className="py-3 px-4">{lang === 'bn' ? 'ইউজার / টেকনিশিয়ান' : 'User / Technician'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'সিস্টেম রোল' : 'System Role'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'পদবী ও ফোন' : 'Designation & Phone'}</th>
                <th className="py-3 px-4">{lang === 'bn' ? 'অনুমতি সমূহ' : 'Active Permissions'}</th>
                <th className="py-3 px-4 text-center">{lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 px-4 text-right">{lang === 'bn' ? 'অ্যাকশন (এডিট / ডিলিট)' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
                      <span>{t.loading}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-400">
                    {t.noData}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isCurrent = currentUser?.id === u.id;
                  const isMainAdmin = u.email === 'admin@glade.com';
                  const permCount = u.permissions?.length || 0;
                  const totalPermCount = Object.keys(availablePermissions).length || 14;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Avatar and Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 border border-slate-200 shadow-xs flex items-center justify-center bg-slate-100">
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className={`w-full h-full flex items-center justify-center font-bold text-xs text-white ${
                                u.is_super_admin 
                                  ? 'bg-purple-600' 
                                  : u.role === 'service_manager' 
                                  ? 'bg-blue-600' 
                                  : u.role === 'technician' 
                                  ? 'bg-amber-600' 
                                  : 'bg-slate-700'
                              }`}>
                                {u.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrent && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-700 font-semibold">
                                  {lang === 'bn' ? 'আপনি' : 'You'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          u.is_super_admin
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : u.role === 'service_manager'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : u.role === 'technician'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : u.role === 'inventory_manager'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}>
                          <ShieldCheck className="w-3 h-3" />
                          <span>{u.role_display || u.role?.replace('_', ' ')}</span>
                        </span>
                      </td>

                      {/* Designation and Phone */}
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-medium text-slate-800">{u.employee_designation || 'Staff'}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          {u.employee_phone ? (
                            <>
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{u.employee_phone}</span>
                            </>
                          ) : (
                            <span className="text-slate-400 italic">No phone</span>
                          )}
                        </div>
                      </td>

                      {/* Permissions Summary */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 text-xs">
                              {u.is_super_admin ? (
                                <span className="text-purple-600 font-semibold">{lang === 'bn' ? 'সকল অনুমতি সক্রিয়' : 'All Permissions'}</span>
                              ) : (
                                <span>{permCount} / {totalPermCount} {lang === 'bn' ? 'অনুমতি' : 'granted'}</span>
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {u.permissions?.slice(0, 3).map((p) => {
                              const pDef = availablePermissions[p];
                              return (
                                <span 
                                  key={p} 
                                  className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium border border-slate-200"
                                >
                                  {pDef ? (lang === 'bn' ? pDef.label_bn : pDef.label) : p}
                                </span>
                              );
                            })}
                            {permCount > 3 && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-50 text-blue-600 font-bold">
                                +{permCount - 3} more
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          u.is_active 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                          <span>{u.is_active ? 'Active' : 'Inactive'}</span>
                        </span>
                      </td>

                      {/* Actions: Edit & Delete */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition-colors"
                            title={lang === 'bn' ? 'এডিট ও অনুমতি' : 'Edit User & Permissions'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                          </button>

                          {!isCurrent && !isMainAdmin && (
                            <button
                              onClick={() => {
                                setDeleteError(null);
                                setUserToDelete(u);
                              }}
                              className="inline-flex items-center p-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 rounded-lg text-xs transition-colors"
                              title={lang === 'bn' ? 'ডিলিট করুন' : 'Delete User'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD NEW USER / TECHNICIAN */}
      {/* ========================================================================= */}
      {createUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-gradient-to-r from-blue-700 to-indigo-700 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <UserPlus className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {lang === 'bn' ? 'নতুন ব্যবহারকারী বা টেকনিশিয়ান তৈরি করুন' : 'Create New User or Technician'}
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    {lang === 'bn' ? 'ইউজারের তথ্য, ছবি ও অনুমতি একসাথেই সেট করুন' : 'Assign login credentials, role, photo & access permissions'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCreateUserModal(false)}
                className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">
                    {lang === 'bn' ? 'পুরো নাম' : 'Full Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mahfuzur Rahman"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>{lang === 'bn' ? 'লগইন ইমেইল' : 'Login Email'} *</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="mahfuz@glade.com"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium bg-blue-50/20"
                  />
                </div>
              </div>

              {/* Password & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-blue-600" />
                    <span>{lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'} *</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showCreatePassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Min 6 characters"
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      className="w-full px-3 py-2 pr-9 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword(!showCreatePassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showCreatePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">
                    {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    placeholder="+880 1712-000000"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Role Selection & Designation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>{lang === 'bn' ? 'সিস্টেম রোল' : 'System Role'} *</span>
                  </label>
                  <select
                    value={createForm.role_name}
                    onChange={(e) => handleRoleChangeForCreate(e.target.value as RoleName)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 bg-white"
                  >
                    <option value="technician">Field Service Technician</option>
                    <option value="service_manager">Service Operations Manager</option>
                    <option value="inventory_manager">Warehouse & Inventory Manager</option>
                    <option value="super_admin">Super Administrator</option>
                    <option value="viewer">Client / Read-Only Viewer</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1 text-xs">
                    {lang === 'bn' ? 'পদবী (Designation)' : 'Role Title'}
                  </label>
                  <input
                    type="text"
                    value={createForm.role_title}
                    onChange={(e) => setCreateForm({ ...createForm, role_title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              {/* Company assignment (essential for Client / Viewer tenant isolation) */}
              <div>
                <label className="font-bold text-slate-700 block mb-1 text-xs flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{lang === 'bn' ? 'সংযুক্ত কোম্পানি (Client/Viewer-এর জন্য আবশ্যক)' : 'Assigned Company (Required for Client / Viewer)'}</span>
                </label>
                <select
                  value={createForm.company_id}
                  onChange={(e) => setCreateForm({ ...createForm, company_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium bg-white"
                >
                  <option value="">{lang === 'bn' ? 'কোনো নির্দিষ্ট কোম্পানি নয় (Internal Staff)' : 'None (Internal Staff)'}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>

              {/* Avatar Selector */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-700 block mb-2 text-xs flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-blue-600" />
                  <span>{lang === 'bn' ? 'প্রোফাইল ছবি / অবতার নির্বাচন করুন:' : 'Profile Picture / Avatar:'}</span>
                </div>

                <div className="flex items-center gap-3 mb-2">
                  <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-blue-500 shadow-sm bg-white flex items-center justify-center flex-shrink-0">
                    {createForm.avatar ? (
                      <img src={createForm.avatar} alt="avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-slate-500">
                        {createForm.name?.charAt(0) || 'U'}
                      </span>
                    )}
                  </div>

                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/... or choose preset below"
                    value={createForm.avatar}
                    onChange={(e) => setCreateForm({ ...createForm, avatar: e.target.value })}
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-800 bg-white"
                  />
                </div>

                <div className="flex gap-2 overflow-x-auto py-1">
                  {PRESET_AVATARS.map((url, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCreateForm({ ...createForm, avatar: url })}
                      className={`w-9 h-9 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-transform hover:scale-105 ${
                        createForm.avatar === url ? 'border-blue-600 ring-2 ring-blue-400/40' : 'border-slate-200'
                      }`}
                    >
                      <img src={url} alt="preset" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Initial Permission Selection */}
              <div className="pt-2">
                <div className="font-bold text-slate-800 text-xs mb-2 flex items-center justify-between">
                  <span>{lang === 'bn' ? 'কার্যনির্বাহী অনুমতিসমূহ (Permissions):' : 'Assigned Permissions:'}</span>
                  <span className="text-[11px] text-blue-600 font-semibold">
                    {createForm.permissions.length} {lang === 'bn' ? 'টি নির্বাচিত' : 'selected'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                  {Object.entries(availablePermissions).map(([key, perm]) => {
                    const isChecked = createForm.permissions.includes(key);
                    return (
                      <label
                        key={key}
                        onClick={() => {
                          setCreateForm(prev => ({
                            ...prev,
                            permissions: prev.permissions.includes(key)
                              ? prev.permissions.filter(p => p !== key)
                              : [...prev.permissions, key]
                          }));
                        }}
                        className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                          isChecked ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}}
                          className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                        />
                        <div className="truncate">
                          <div className={`font-semibold ${isChecked ? 'text-blue-900' : 'text-slate-800'}`}>
                            {lang === 'bn' ? perm.label_bn : perm.label}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {lang === 'bn' ? perm.category_bn : perm.category}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateUserModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {saving ? (lang === 'bn' ? 'তৈরি হচ্ছে...' : 'Creating...') : (lang === 'bn' ? 'ইউজার তৈরি করুন' : 'Create User Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: FULL EDIT USER & PERMISSIONS */}
      {/* ========================================================================= */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 border border-blue-400/40 shadow-sm flex items-center justify-center bg-slate-800">
                  {editForm.avatar ? (
                    <img src={editForm.avatar} alt={editForm.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
                      {editForm.name.charAt(0) || 'U'}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>{lang === 'bn' ? 'ব্যবহারকারী এডিট ও অনুমতি নির্ধারণ' : 'Edit User & Permissions'}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-medium border border-blue-400/30">
                      {selectedUser.name}
                    </span>
                  </h3>
                  <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                    <span>{selectedUser.email}</span>
                    <span>•</span>
                    <span className="capitalize">{editForm.role_name?.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedUser(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2">
              <button
                type="button"
                onClick={() => setEditActiveTab('profile')}
                className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors ${
                  editActiveTab === 'profile'
                    ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserIcon className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ইউজার তথ্য ও ছবি' : 'Profile & Avatar'}</span>
              </button>

              <button
                type="button"
                onClick={() => setEditActiveTab('permissions')}
                className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-2 transition-colors ${
                  editActiveTab === 'permissions'
                    ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Key className="w-4 h-4" />
                <span>{lang === 'bn' ? 'অনুমতি নিয়ন্ত্রণ' : 'Permissions Matrix'}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-800">
                  {selectedPerms.length}
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="flex-1 overflow-y-auto p-6 flex flex-col justify-between">
              {/* TAB 1: USER PROFILE & AVATAR EDIT */}
              {editActiveTab === 'profile' && (
                <div className="space-y-4">
                  {/* Avatar Picker Block */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="font-bold text-slate-700 block mb-2 text-xs flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-blue-600" />
                        <span>{lang === 'bn' ? 'প্রোফাইল ছবি পরিবর্তন করুন:' : 'Change Profile Picture:'}</span>
                      </span>
                      {editForm.avatar && (
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, avatar: '' })}
                          className="text-[11px] text-red-500 hover:underline"
                        >
                          {lang === 'bn' ? 'ছবি মুছুন' : 'Remove Image'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-blue-500 shadow-sm bg-white flex items-center justify-center flex-shrink-0">
                        {editForm.avatar ? (
                          <img src={editForm.avatar} alt="avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-sm font-bold text-slate-500">
                            {editForm.name?.charAt(0) || 'U'}
                          </span>
                        )}
                      </div>

                      <input
                        type="url"
                        placeholder="https://images.unsplash.com/... or choose preset"
                        value={editForm.avatar}
                        onChange={(e) => setEditForm({ ...editForm, avatar: e.target.value })}
                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-800 bg-white"
                      />
                    </div>

                    <div className="flex gap-2 overflow-x-auto py-1">
                      {PRESET_AVATARS.map((url, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setEditForm({ ...editForm, avatar: url })}
                          className={`w-9 h-9 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-transform hover:scale-105 ${
                            editForm.avatar === url ? 'border-blue-600 ring-2 ring-blue-400/40' : 'border-slate-200'
                          }`}
                        >
                          <img src={url} alt="preset" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Name and Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'পুরো নাম' : 'Full Name'} *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'লগইন ইমেইল' : 'Login Email'} *
                      </label>
                      <input
                        type="email"
                        required
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
                      />
                    </div>
                  </div>

                  {/* Phone & System Role */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'}
                      </label>
                      <input
                        type="text"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'সিস্টেম রোল (Role)' : 'System Role'} *
                      </label>
                      <select
                        value={editForm.role_name}
                        onChange={(e) => setEditForm({ ...editForm, role_name: e.target.value as RoleName })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 bg-white"
                      >
                        <option value="technician">Field Service Technician</option>
                        <option value="service_manager">Service Operations Manager</option>
                        <option value="inventory_manager">Warehouse & Inventory Manager</option>
                        <option value="super_admin">Super Administrator</option>
                        <option value="viewer">Client / Read-Only Viewer</option>
                      </select>
                    </div>
                  </div>

                  {/* Role Title & Active Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'পদবী (Designation)' : 'Role Title'}
                      </label>
                      <input
                        type="text"
                        value={editForm.role_title}
                        onChange={(e) => setEditForm({ ...editForm, role_title: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'কোম্পানি (Client/Viewer)' : 'Assigned Company'}
                      </label>
                      <select
                        value={editForm.company_id}
                        onChange={(e) => setEditForm({ ...editForm, company_id: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                      >
                        <option value="">None (Internal Staff)</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1 text-xs">
                        {lang === 'bn' ? 'অ্যাকাউন্ট স্ট্যাটাস' : 'Account Status'}
                      </label>
                      <label className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editForm.is_active}
                          onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                          className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                        />
                        <span className="text-xs font-semibold text-slate-800">
                          {editForm.is_active ? (lang === 'bn' ? 'সক্রিয় (Active)' : 'Active Account') : (lang === 'bn' ? 'নিষ্ক্রিয় (Deactivated)' : 'Deactivated')}
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Password Reset Toggle */}
                  <div className="pt-2 border-t border-slate-100">
                    <label className="font-bold text-slate-700 block mb-1 text-xs">
                      {lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন (নতুন পাসওয়ার্ড দিতে চাইলে)' : 'Reset Password (optional)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showEditPassword ? 'text' : 'password'}
                        minLength={6}
                        placeholder="Leave blank to keep current password"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        className="w-full px-3 py-2 pr-9 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPassword(!showEditPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PERMISSIONS MATRIX EDIT */}
              {editActiveTab === 'permissions' && (
                <div className="space-y-4">
                  {/* Presets Bar */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>{lang === 'bn' ? 'দ্রুত প্রিসেট অনুমতি (Quick Presets)' : 'Quick Permission Presets'}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApplyPreset('technician')}
                        className="px-2.5 py-1 bg-white hover:bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-xs font-medium transition-colors"
                      >
                        🛠️ {lang === 'bn' ? 'ফিল্ড টেকনিশিয়ান' : 'Field Technician'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyPreset('approver')}
                        className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-900 border border-blue-200 rounded-lg text-xs font-medium transition-colors"
                      >
                        📑 {lang === 'bn' ? 'সার্ভিস ম্যানেজার' : 'Service Manager'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyPreset('inventory')}
                        className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg text-xs font-medium transition-colors"
                      >
                        📦 {lang === 'bn' ? 'ইনভেন্টরি ম্যানেজার' : 'Inventory Officer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyPreset('all')}
                        className="px-2.5 py-1 bg-white hover:bg-purple-50 text-purple-900 border border-purple-200 rounded-lg text-xs font-medium transition-colors"
                      >
                        ⚡ {lang === 'bn' ? 'সকল অনুমতি দিন' : 'Grant All'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyPreset('none')}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium transition-colors"
                      >
                        ❌ {lang === 'bn' ? 'মুছে ফেলুন' : 'Clear All'}
                      </button>
                    </div>
                  </div>

                  {/* Permissions Checklist Grouped by Module */}
                  <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                    {Object.entries(categories).map(([catName, perms]) => {
                      const allCatSelected = perms.every(p => selectedPerms.includes(p.key));
                      return (
                        <div key={catName} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                          <div className="bg-slate-100/70 px-3.5 py-2 flex items-center justify-between border-b border-slate-200">
                            <span className="font-bold text-xs text-slate-800">{catName}</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (allCatSelected) {
                                  setSelectedPerms(prev => prev.filter(p => !perms.some(item => item.key === p)));
                                } else {
                                  const toAdd = perms.map(p => p.key);
                                  setSelectedPerms(prev => Array.from(new Set([...prev, ...toAdd])));
                                }
                              }}
                              className="text-[11px] text-blue-600 hover:underline font-semibold"
                            >
                              {allCatSelected ? 'Deselect All' : 'Select All'}
                            </button>
                          </div>

                          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {perms.map(p => {
                              const checked = selectedPerms.includes(p.key);
                              return (
                                <label
                                  key={p.key}
                                  onClick={() => handleTogglePermission(p.key)}
                                  className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-all ${
                                    checked 
                                      ? 'bg-blue-50/70 border-blue-300 text-blue-900 font-semibold' 
                                      : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {}}
                                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                                  />
                                  <div className="truncate">
                                    <div>{lang === 'bn' ? p.label_bn : p.label}</div>
                                    <div className="text-[10px] text-slate-400 font-normal truncate">
                                      {lang === 'bn' ? p.description_bn : p.description}
                                    </div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-semibold"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-2 disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'}</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{lang === 'bn' ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: DELETE CONFIRMATION */}
      {/* ========================================================================= */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900">
                {lang === 'bn' ? 'ব্যবহারকারী ডিলিট নিশ্চিতকরণ' : 'Delete User Account?'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {lang === 'bn' ? (
                  <>
                    আপনি কি নিশ্চিত যে আপনি <span className="font-bold text-slate-800">"{userToDelete.name}"</span> ({userToDelete.email}) একাউন্টটি স্থায়ীভাবে ডিলিট করতে চান?
                  </>
                ) : (
                  <>
                    Are you sure you want to permanently delete <span className="font-bold text-slate-800">"{userToDelete.name}"</span> ({userToDelete.email})? This action cannot be undone.
                  </>
                )}
              </p>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                disabled={deleting}
                className="px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-semibold transition-colors"
              >
                {lang === 'bn' ? 'না, বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={deleting}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-md shadow-red-500/20 flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{lang === 'bn' ? 'মুছে ফেলা হচ্ছে...' : 'Deleting...'}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'হ্যাঁ, ডিলিট করুন' : 'Confirm Delete'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
