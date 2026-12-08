import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  UserPlus,
  Watch,
  X,
} from 'lucide-react';
import type {
  AlertRecord,
  AuditLogEntry,
  PatientRecord,
  SystemSettings,
  UserProfile,
} from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { PatientStatusBadge, WearableStatusLabel } from './StatusIndicator.tsx';
import { WearableModule } from './WearableModule.tsx';
import { AiAnalysisModule } from './AiAnalysisModule.tsx';
import { ReportsModule } from './ReportsModule.tsx';

interface AdminDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type AdminNav =
  | 'overview'
  | 'patients'
  | 'staff'
  | 'wearables'
  | 'ai'
  | 'analytics'
  | 'settings'
  | 'audit';

export function AdminDashboard({ user, onLogout, onNotify }: AdminDashboardProps) {
  const [nav, setNav] = useState<AdminNav>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalPatients: 0,
    totalNurses: 0,
    activeWearables: 0,
    activeAlerts: 0,
    pendingReviews: 0,
    facilityStatus: 'Operational · Demo Mode',
  });
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({
    hospitalName: '',
    facilityCode: '',
    supportPhone: '',
    restlessnessThreshold: 65,
    inactivityThresholdMinutes: 120,
    missedCheckInHours: 24,
    notifyCaregiversOnHighAlert: true,
    simulationDefault: true,
  });

  // Modals & forms
  const [newPatientOpen, setNewPatientOpen] = useState(false);
  const [newPatientForm, setNewPatientForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dob: '',
    unit: 'Ward 3B · Serenity Care',
    room: '',
    assignedNurseId: '',
  });
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);

  const [newStaffOpen, setNewStaffOpen] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'nurse' as 'nurse' | 'admin',
    unit: 'Ward 3B · Serenity Care',
    title: 'Registered Nurse',
  });

  const [auditSearch, setAuditSearch] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAdminData = async () => {
    try {
      const [overview, nurseAlerts] = await Promise.all([
        apiRequest<{
          stats: typeof stats;
          patients: PatientRecord[];
          staff: UserProfile[];
          settings: SystemSettings;
          auditLogs: AuditLogEntry[];
        }>('/api/admin/overview'),
        apiRequest<{ alerts: AlertRecord[] }>('/api/nurse/overview'),
      ]);
      setStats(overview.stats);
      setPatients(overview.patients);
      setStaff(overview.staff);
      setSettings(overview.settings);
      setAuditLogs(overview.auditLogs);
      setAlerts(nurseAlerts.alerts);
      if (!newPatientForm.assignedNurseId) {
        const firstNurse = overview.staff.find((s) => s.role === 'nurse' && s.active);
        if (firstNurse) {
          setNewPatientForm((prev) => ({ ...prev, assignedNurseId: firstNurse.id }));
        }
      }
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/patients', {
        method: 'POST',
        body: JSON.stringify(newPatientForm),
      });
      setNewPatientOpen(false);
      setNewPatientForm({
        fullName: '',
        email: '',
        phone: '',
        dob: '',
        unit: 'Ward 3B · Serenity Care',
        room: '',
        assignedNurseId: staff.find((s) => s.role === 'nurse')?.id || '',
      });
      await loadAdminData();
      onNotify('success', 'Patient registered and assigned wearable created.');
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to register patient.');
    }
  };

  const handleUpdatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    try {
      await apiRequest(`/api/admin/patients/${editingPatient.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editingPatient.fullName,
          unit: editingPatient.unit,
          room: editingPatient.room,
          assignedNurseId: editingPatient.assignedNurseId,
          active: editingPatient.active,
        }),
      });
      setEditingPatient(null);
      await loadAdminData();
      onNotify('success', 'Patient record updated.');
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update patient.');
    }
  };

  const handleTogglePatientActive = async (pat: PatientRecord) => {
    try {
      await apiRequest(`/api/admin/patients/${pat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !pat.active }),
      });
      await loadAdminData();
      onNotify('success', `${pat.fullName} account ${!pat.active ? 'activated' : 'deactivated'}.`);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update access.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify(newStaffForm),
      });
      setNewStaffOpen(false);
      setNewStaffForm({
        fullName: '',
        email: '',
        phone: '',
        role: 'nurse',
        unit: 'Ward 3B · Serenity Care',
        title: 'Registered Nurse',
      });
      await loadAdminData();
      onNotify('success', 'Staff account created.');
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create staff account.');
    }
  };

  const handleToggleStaffActive = async (member: UserProfile) => {
    try {
      await apiRequest(`/api/admin/staff/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !member.active }),
      });
      await loadAdminData();
      onNotify('success', `${member.fullName} ${!member.active ? 'reactivated' : 'deactivated'}.`);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update staff status.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      await loadAdminData();
      onNotify('success', 'Facility settings and alert thresholds updated.');
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const nurses = staff.filter((s) => s.role === 'nurse');
  const filteredAudits = auditLogs.filter(
    (log) =>
      !auditSearch.trim() ||
      log.actorName.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.details.toLowerCase().includes(auditSearch.toLowerCase())
  );

  const navItems: { id: AdminNav; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'patients', label: 'Patient Management', icon: Users },
    { id: 'staff', label: 'Staff Management', icon: UserPlus },
    { id: 'wearables', label: 'Wearable Fleet', icon: Watch },
    { id: 'ai', label: 'Pattern Analysis', icon: Cpu },
    { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'settings', label: 'System Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: FileSpreadsheet },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1526] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Admin Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#08111E] text-white flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
            <BrandLogo variant="dark" size="sm" />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 py-3 border-b border-white/10 text-xs">
            <p className="text-slate-400">Hospital Administration</p>
            <p className="font-semibold text-emerald-300 mt-0.5 truncate">
              {settings.hospitalName || 'Saint Jude Behavioral Care'}
            </p>
          </div>

          <nav className="p-3 space-y-1" aria-label="Hospital administration navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNav(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/20"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-semibold text-xs">
                {user.fullName[0]}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.title || 'Administrator'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display font-bold text-base sm:text-lg text-[#0A1628]">
                {navItems.find((n) => n.id === nav)?.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {settings.facilityCode}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            <span className="hidden sm:inline">{stats.facilityStatus}</span>
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ) : (
            <>
              {nav === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {[
                      { label: 'Total Patients', value: stats.totalPatients },
                      { label: 'Total Nurses', value: stats.totalNurses },
                      { label: 'Active Wearables', value: stats.activeWearables },
                      { label: 'New Alerts', value: stats.activeAlerts },
                      { label: 'Pending Reviews', value: stats.pendingReviews },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs text-slate-500">{kpi.label}</p>
                        <p className="mt-2 font-display font-bold text-2xl sm:text-3xl text-[#0A1628] tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <ReportsModule onNotify={onNotify} />
                </div>
              )}

              {nav === 'patients' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-semibold text-base text-[#0A1628]">
                      Hospital Patient Directory ({patients.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setNewPatientOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Register Patient</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                            <th className="py-3 px-4">Code</th>
                            <th className="py-3 px-4">Patient</th>
                            <th className="py-3 px-4">Unit / Room</th>
                            <th className="py-3 px-4">Assigned Nurse</th>
                            <th className="py-3 px-4">Wearable</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Access</th>
                            <th className="py-3 px-4 text-right">Manage</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {patients.map((pat) => (
                            <tr key={pat.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4 font-mono font-semibold text-[#0A1628]">
                                {pat.patientCode}
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-[#0A1628]">{pat.fullName}</p>
                                <p className="text-[11px] text-slate-500">{pat.email}</p>
                              </td>
                              <td className="py-3.5 px-4 text-slate-600">
                                {pat.unit} · Rm {pat.room}
                              </td>
                              <td className="py-3.5 px-4 text-slate-700">{pat.assignedNurseName}</td>
                              <td className="py-3.5 px-4">
                                <WearableStatusLabel
                                  status={pat.wearableConnection || 'Disconnected'}
                                />
                              </td>
                              <td className="py-3.5 px-4">
                                <PatientStatusBadge status={pat.status} />
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`font-semibold ${
                                    pat.active ? 'text-emerald-700' : 'text-slate-400'
                                  }`}
                                >
                                  {pat.active ? 'Active' : 'Deactivated'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setEditingPatient(pat)}
                                  className="px-2.5 py-1 rounded border border-slate-200 hover:border-emerald-600 font-semibold text-[#0A1628]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePatientActive(pat)}
                                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-100 font-medium text-slate-600"
                                >
                                  {pat.active ? 'Deactivate' : 'Activate'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {nav === 'staff' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-semibold text-base text-[#0A1628]">
                      Clinical &amp; Administrative Staff ({staff.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setNewStaffOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Add Staff Member</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                            <th className="py-3 px-4">Staff Member</th>
                            <th className="py-3 px-4">Role</th>
                            <th className="py-3 px-4">Unit</th>
                            <th className="py-3 px-4">Phone</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {staff.map((member) => (
                            <tr key={member.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-[#0A1628]">{member.fullName}</p>
                                <p className="text-[11px] text-slate-500">{member.email}</p>
                              </td>
                              <td className="py-3.5 px-4 capitalize text-slate-700">
                                {member.role === 'admin' ? 'Hospital Admin' : 'Nurse / Clinical'}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600">{member.unit || '—'}</td>
                              <td className="py-3.5 px-4 font-mono text-slate-600">{member.phone}</td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`font-semibold ${
                                    member.active ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {member.active ? 'Active' : 'Deactivated'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {member.id !== user.id && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStaffActive(member)}
                                    className="px-3 py-1 rounded border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"
                                  >
                                    {member.active ? 'Deactivate' : 'Reactivate'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {nav === 'wearables' && (
                <WearableModule onNotify={onNotify} onDataChanged={loadAdminData} />
              )}

              {nav === 'ai' && (
                <AiAnalysisModule
                  patients={patients}
                  alerts={alerts}
                  onNotify={onNotify}
                  onRefresh={loadAdminData}
                />
              )}

              {nav === 'analytics' && <ReportsModule onNotify={onNotify} />}

              {nav === 'settings' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-white rounded-xl border border-slate-200 p-6 max-w-2xl space-y-6"
                >
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#0A1628]">
                      Facility &amp; Safety-Threshold Configuration
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure hospital profile and default thresholds governing alert generation.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="set-hosp" className="block text-xs font-semibold text-slate-700 mb-1">
                        Hospital / Facility Name
                      </label>
                      <input
                        id="set-hosp"
                        type="text"
                        required
                        value={settings.hospitalName}
                        onChange={(e) => setSettings({ ...settings, hospitalName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="set-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nursing Station Support Phone
                      </label>
                      <input
                        id="set-phone"
                        type="text"
                        required
                        value={settings.supportPhone}
                        onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <label htmlFor="set-rest" className="block text-xs font-semibold text-slate-700 mb-1">
                        Restlessness Threshold (20–95)
                      </label>
                      <input
                        id="set-rest"
                        type="number"
                        min={20}
                        max={95}
                        value={settings.restlessnessThreshold}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            restlessnessThreshold: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="set-inact" className="block text-xs font-semibold text-slate-700 mb-1">
                        Inactivity Window (min)
                      </label>
                      <input
                        id="set-inact"
                        type="number"
                        min={30}
                        max={360}
                        value={settings.inactivityThresholdMinutes}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            inactivityThresholdMinutes: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="set-ci" className="block text-xs font-semibold text-slate-700 mb-1">
                        Missed Check-in Window (hrs)
                      </label>
                      <input
                        id="set-ci"
                        type="number"
                        min={6}
                        max={72}
                        value={settings.missedCheckInHours}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            missedCheckInHours: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notifyCaregiversOnHighAlert}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            notifyCaregiversOnHighAlert: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>Notify explicitly authorized caregivers when a high-priority review begins</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.simulationDefault}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            simulationDefault: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>Default newly paired wearables to Demo Simulation Mode</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingSettings ? 'Saving Configuration...' : 'Save System Settings'}
                  </button>
                </form>
              )}

              {nav === 'audit' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-semibold text-base text-[#0A1628]">
                      Security &amp; Activity Audit Trail
                    </h2>
                    <input
                      type="search"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Filter audit events..."
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {filteredAudits.map((log) => (
                      <div key={log.id} className="p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-[#0A1628]">
                              {log.action}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="text-emerald-700 font-medium">{log.actorName}</span>
                          </div>
                          <p className="text-slate-600 mt-1">{log.details}</p>
                        </div>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Register Patient Modal */}
      {newPatientOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreatePatient}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0A1628]">Register Patient</h3>
              <button type="button" onClick={() => setNewPatientOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newPatientForm.fullName}
              onChange={(e) => setNewPatientForm({ ...newPatientForm, fullName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={newPatientForm.email}
              onChange={(e) => setNewPatientForm({ ...newPatientForm, email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Room (e.g. 314)"
                value={newPatientForm.room}
                onChange={(e) => setNewPatientForm({ ...newPatientForm, room: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="date"
                value={newPatientForm.dob}
                onChange={(e) => setNewPatientForm({ ...newPatientForm, dob: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <select
              value={newPatientForm.assignedNurseId}
              onChange={(e) =>
                setNewPatientForm({ ...newPatientForm, assignedNurseId: e.target.value })
              }
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="">Select Assigned Nurse</option>
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.fullName} ({n.unit})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewPatientOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold"
              >
                Register Patient
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Patient Modal */}
      {editingPatient && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleUpdatePatient}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0A1628]">
                Edit {editingPatient.patientCode}
              </h3>
              <button type="button" onClick={() => setEditingPatient(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editingPatient.fullName}
              onChange={(e) => setEditingPatient({ ...editingPatient, fullName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={editingPatient.unit}
                onChange={(e) => setEditingPatient({ ...editingPatient, unit: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                value={editingPatient.room}
                onChange={(e) => setEditingPatient({ ...editingPatient, room: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <select
              value={editingPatient.assignedNurseId}
              onChange={(e) =>
                setEditingPatient({ ...editingPatient, assignedNurseId: e.target.value })
              }
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {nurses.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.fullName}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Staff Modal */}
      {newStaffOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreateStaff}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0A1628]">Add Staff Account</h3>
              <button type="button" onClick={() => setNewStaffOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Full Name (e.g. Jordan Patel, RN)"
              value={newStaffForm.fullName}
              onChange={(e) => setNewStaffForm({ ...newStaffForm, fullName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={newStaffForm.email}
              onChange={(e) => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newStaffForm.role}
                onChange={(e) =>
                  setNewStaffForm({ ...newStaffForm, role: e.target.value as 'nurse' | 'admin' })
                }
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="nurse">Nurse / Clinical</option>
                <option value="admin">Hospital Admin</option>
              </select>
              <input
                type="text"
                placeholder="Care Unit"
                value={newStaffForm.unit}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, unit: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewStaffOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold"
              >
                Create Staff Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
