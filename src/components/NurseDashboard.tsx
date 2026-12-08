import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardList,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  User,
  Users,
  Watch,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AlertRecord,
  AlertStatus,
  AppNotification,
  DailyCheckIn,
  ObservationNote,
  PatientRecord,
  PatientStatus,
  SensorReading,
  UserProfile,
  WearableDevice,
} from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { BrandLogo } from './BrandLogo.tsx';
import {
  AlertPriorityLabel,
  AlertStatusLabel,
  PatientStatusBadge,
  WearableStatusLabel,
} from './StatusIndicator.tsx';
import { WearableModule } from './WearableModule.tsx';
import { AiAnalysisModule } from './AiAnalysisModule.tsx';
import { ReportsModule } from './ReportsModule.tsx';

interface NurseDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type NurseNav =
  | 'overview'
  | 'patients'
  | 'alerts'
  | 'checkins'
  | 'wearables'
  | 'ai'
  | 'reports'
  | 'profile';

export function NurseDashboard({ user, onLogout, onNotify }: NurseDashboardProps) {
  const [nav, setNav] = useState<NurseNav>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalAssignedPatients: 0,
    activeAlerts: 0,
    pendingReviews: 0,
    completedCheckIns: 0,
  });
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [recentCheckIns, setRecentCheckIns] = useState<
    (DailyCheckIn & { patientName: string; patientCode: string })[]
  >([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PatientStatus | 'All'>('All');
  const [alertFilter, setAlertFilter] = useState<AlertStatus | 'All'>('All');

  // Patient Detail View
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [patientDetail, setPatientDetail] = useState<{
    patient: PatientRecord;
    wearable: WearableDevice | null;
    readings: SensorReading[];
    checkIns: DailyCheckIn[];
    alerts: AlertRecord[];
    observations: ObservationNote[];
  } | null>(null);
  const [obsNote, setObsNote] = useState('');
  const [savingObs, setSavingObs] = useState(false);

  // Alert Resolution Modal
  const [resolvingAlert, setResolvingAlert] = useState<AlertRecord | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const data = await apiRequest<{
        stats: typeof stats;
        patients: PatientRecord[];
        alerts: AlertRecord[];
        recentCheckIns: (DailyCheckIn & { patientName: string; patientCode: string })[];
        notifications: AppNotification[];
      }>('/api/nurse/overview');
      setStats(data.stats);
      setPatients(data.patients);
      setAlerts(data.alerts);
      setRecentCheckIns(data.recentCheckIns);
      setNotifications(data.notifications);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load nurse dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const loadPatientDetail = async (id: string) => {
    try {
      const detail = await apiRequest<{
        patient: PatientRecord;
        wearable: WearableDevice | null;
        readings: SensorReading[];
        checkIns: DailyCheckIn[];
        alerts: AlertRecord[];
        observations: ObservationNote[];
      }>(`/api/patients/${id}`);
      setPatientDetail(detail);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load patient details.');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      loadPatientDetail(selectedPatientId);
    }
  }, [selectedPatientId]);

  const handleAlertStatusUpdate = async (
    alert: AlertRecord,
    nextStatus: AlertStatus,
    notesText?: string
  ) => {
    setUpdatingAlertId(alert.id);
    try {
      await apiRequest(`/api/alerts/${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, resolutionNotes: notesText }),
      });
      await loadOverview();
      if (selectedPatientId) {
        await loadPatientDetail(selectedPatientId);
      }
      setResolvingAlert(null);
      setResolutionNotes('');
      onNotify('success', `Alert updated to "${nextStatus}".`);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update alert.');
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || obsNote.trim().length < 3) return;
    setSavingObs(true);
    try {
      await apiRequest(`/api/patients/${selectedPatientId}/observations`, {
        method: 'POST',
        body: JSON.stringify({ note: obsNote.trim() }),
      });
      setObsNote('');
      await loadPatientDetail(selectedPatientId);
      onNotify('success', 'Clinical observation saved to patient record.');
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save observation.');
    } finally {
      setSavingObs(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const filteredPatients = patients.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.patientCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.room.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredAlerts = alerts.filter((a) => {
    const matchesSearch =
      !searchQuery.trim() ||
      a.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.patientCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = alertFilter === 'All' || a.status === alertFilter;
    return matchesSearch && matchesStatus;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const navItems: { id: NurseNav; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'patients', label: 'Patients', icon: Users },
    {
      id: 'alerts',
      label: 'Alert Centre',
      icon: ShieldAlert,
      badge: stats.pendingReviews > 0 ? stats.pendingReviews : undefined,
    },
    { id: 'checkins', label: 'Check-ins', icon: ClipboardList },
    { id: 'wearables', label: 'Wearables', icon: Watch },
    { id: 'ai', label: 'Pattern Analysis', icon: Cpu },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const openPatientProfile = (patientId: string) => {
    setSelectedPatientId(patientId);
    setNav('patients');
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1526] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Clinical Sidebar */}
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
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 py-3 border-b border-white/10 text-xs">
            <p className="text-slate-400">Clinical Roster</p>
            <p className="font-semibold text-emerald-300 mt-0.5 truncate">
              {user.unit || 'Ward 3B · Serenity Care'}
            </p>
          </div>

          <nav className="p-3 space-y-1" aria-label="Nurse dashboard navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNav(item.id);
                    if (item.id !== 'patients') setSelectedPatientId(null);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 tabular-nums">
                      {item.badge}
                    </span>
                  )}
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
              <p className="text-[11px] text-slate-400 truncate">{user.title || 'Registered Nurse'}</p>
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

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Clinical Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base sm:text-lg text-[#0A1628] truncate">
                {navItems.find((n) => n.id === nav)?.label}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">{todayLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient ID or name..."
                aria-label="Search patients or alerts"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Toggle notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-display font-semibold text-xs text-[#0A1628]">
                      Notifications ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">No notifications.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div key={n.id} className={`p-3.5 text-xs ${n.read ? '' : 'bg-emerald-50/40'}`}>
                          <p className="font-semibold text-[#0A1628]">{n.title}</p>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW VIEW */}
              {nav === 'overview' && (
                <div className="space-y-6">
                  {/* KPI Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Assigned Patients', value: stats.totalAssignedPatients },
                      { label: 'Active Alerts', value: stats.activeAlerts },
                      { label: 'Pending Reviews', value: stats.pendingReviews },
                      { label: 'Completed Check-ins', value: stats.completedCheckIns },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs text-slate-500">{kpi.label}</p>
                        <p className="mt-2 font-display font-bold text-2xl sm:text-3xl text-[#0A1628] tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Non-diagnostic Reminder */}
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex items-center justify-between gap-4">
                    <span>
                      Alerts indicate movement or check-in pattern variations requiring human staff
                      review—not automatic psychiatric diagnoses.
                    </span>
                    <button
                      type="button"
                      onClick={() => setNav('alerts')}
                      className="text-emerald-700 font-semibold whitespace-nowrap hover:underline"
                    >
                      Open Alert Centre →
                    </button>
                  </div>

                  {/* Assigned Patients Table */}
                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display font-semibold text-base text-[#0A1628]">
                        Assigned Patient Monitoring
                      </h2>
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        {(['All', 'Stable', 'Attention Required', 'Alert Active', 'Offline'] as const).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatusFilter(st)}
                              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                                statusFilter === st
                                  ? 'bg-white text-[#0A1628] shadow-sm'
                                  : 'text-slate-600 hover:text-[#0A1628]'
                              }`}
                            >
                              {st}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                            <th className="py-3 px-4">Patient ID</th>
                            <th className="py-3 px-4">Patient Name</th>
                            <th className="py-3 px-4">Current Status</th>
                            <th className="py-3 px-4">Last Check-in</th>
                            <th className="py-3 px-4">Wearable</th>
                            <th className="py-3 px-4">Recent Alert</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredPatients.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-500">
                                No assigned patients match your current search or filter.
                              </td>
                            </tr>
                          ) : (
                            filteredPatients.map((pat) => {
                              const latestAlert = alerts.find(
                                (a) => a.patientId === pat.id && a.status !== 'Resolved'
                              );
                              return (
                                <tr
                                  key={pat.id}
                                  onClick={() => openPatientProfile(pat.id)}
                                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                                >
                                  <td className="py-3.5 px-4 font-mono font-semibold text-[#0A1628] tabular-nums">
                                    {pat.patientCode}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <p className="font-semibold text-[#0A1628]">{pat.fullName}</p>
                                    <p className="text-[11px] text-slate-500">Room {pat.room}</p>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <PatientStatusBadge status={pat.status} />
                                  </td>
                                  <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                                    {pat.lastCheckInAt
                                      ? `${new Date(pat.lastCheckInAt).toLocaleDateString()} · ${
                                          pat.lastCheckInMood || 'Logged'
                                        }`
                                      : 'Pending'}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <WearableStatusLabel
                                      status={pat.wearableConnection || 'Disconnected'}
                                    />
                                  </td>
                                  <td className="py-3.5 px-4 text-slate-600">
                                    {latestAlert ? latestAlert.category : 'None active'}
                                  </td>
                                  <td className="py-3.5 px-4 text-right">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openPatientProfile(pat.id);
                                      }}
                                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-600 text-xs font-semibold text-[#0A1628]"
                                    >
                                      View Profile
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PATIENTS TAB (LIST OR PATIENT DETAIL) */}
              {nav === 'patients' && (
                <>
                  {selectedPatientId && patientDetail ? (
                    <div className="space-y-6">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPatientId(null);
                          setPatientDetail(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0A1628]"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to Assigned Patient Roster</span>
                      </button>

                      {/* Patient Header Card */}
                      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs font-semibold text-emerald-700">
                              {patientDetail.patient.patientCode}
                            </span>
                            <span className="text-slate-300">·</span>
                            <PatientStatusBadge status={patientDetail.patient.status} />
                          </div>
                          <h2 className="font-display font-bold text-2xl text-[#0A1628] mt-1">
                            {patientDetail.patient.fullName}
                          </h2>
                          <p className="text-xs text-slate-500 mt-1">
                            {patientDetail.patient.unit} · Room {patientDetail.patient.room} · DOB{' '}
                            {patientDetail.patient.dob}
                          </p>
                        </div>

                        <div className="flex items-center gap-6 text-xs">
                          <div>
                            <span className="text-slate-500 block">Wearable Band</span>
                            <span className="font-mono font-semibold text-[#0A1628]">
                              {patientDetail.wearable?.deviceCode || 'Unassigned'} (
                              {patientDetail.wearable?.batteryPct ?? 0}%)
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Connection</span>
                            <WearableStatusLabel
                              status={patientDetail.wearable?.connectionStatus || 'Disconnected'}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Movement Pattern Summary Chart + Alerts */}
                        <div className="lg:col-span-7 space-y-6">
                          <div className="bg-white rounded-xl border border-slate-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="font-display font-semibold text-sm text-[#0A1628]">
                                Movement &amp; Restlessness History (Simulated Band Telemetry)
                              </h3>
                              <Activity className="w-4 h-4 text-emerald-600" />
                            </div>
                            <div className="h-56">
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                  data={patientDetail.readings.map((r) => ({
                                    time: new Date(r.timestamp).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }),
                                    movement: r.movementIndex,
                                    restlessness: r.restlessnessScore,
                                  }))}
                                  margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
                                >
                                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 100]} />
                                  <Tooltip />
                                  <Area
                                    type="monotone"
                                    dataKey="movement"
                                    name="Movement"
                                    stroke="#0D9488"
                                    fill="#0D9488"
                                    fillOpacity={0.14}
                                  />
                                  <Area
                                    type="monotone"
                                    dataKey="restlessness"
                                    name="Restlessness"
                                    stroke="#D97706"
                                    fill="#D97706"
                                    fillOpacity={0.14}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          {/* Check-ins & Historical Alerts */}
                          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-slate-200">
                              <h3 className="font-display font-semibold text-sm text-[#0A1628]">
                                Recent Patient Check-ins
                              </h3>
                            </div>
                            <div className="divide-y divide-slate-100">
                              {patientDetail.checkIns.length === 0 ? (
                                <p className="p-5 text-xs text-slate-500">No check-ins yet.</p>
                              ) : (
                                patientDetail.checkIns.slice(0, 6).map((ci) => (
                                  <div key={ci.id} className="p-4 flex items-start justify-between gap-4 text-xs">
                                    <div>
                                      <p className="font-semibold text-[#0A1628]">Mood: {ci.mood}</p>
                                      {ci.notes && (
                                        <p className="text-slate-600 mt-1">{ci.notes}</p>
                                      )}
                                    </div>
                                    <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                                      {new Date(ci.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Nurse Observation Form & Timeline */}
                        <div className="lg:col-span-5 space-y-6">
                          <form
                            onSubmit={handleAddObservation}
                            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                          >
                            <h3 className="font-display font-semibold text-sm text-[#0A1628]">
                              Record Clinical Observation
                            </h3>
                            <textarea
                              rows={3}
                              required
                              value={obsNote}
                              onChange={(e) => setObsNote(e.target.value)}
                              placeholder="Document direct observation, rounding check, or patient conversation..."
                              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
                            />
                            <button
                              type="submit"
                              disabled={savingObs}
                              className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60"
                            >
                              {savingObs ? 'Saving Observation...' : 'Save Observation Note'}
                            </button>
                          </form>

                          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-slate-200">
                              <h3 className="font-display font-semibold text-sm text-[#0A1628]">
                                Care Notes &amp; Alert Timeline
                              </h3>
                            </div>
                            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                              {patientDetail.observations.map((obs) => (
                                <div key={obs.id} className="p-4 text-xs space-y-1">
                                  <div className="flex items-center justify-between text-slate-500">
                                    <span className="font-semibold text-[#0A1628]">
                                      {obs.authorName}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {new Date(obs.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">{obs.note}</p>
                                </div>
                              ))}
                              {patientDetail.alerts.map((al) => (
                                <div key={al.id} className="p-4 text-xs space-y-1 bg-slate-50/70">
                                  <div className="flex items-center justify-between">
                                    <AlertStatusLabel status={al.status} />
                                    <span className="font-mono text-slate-400 tabular-nums">
                                      {new Date(al.triggerTimestamp).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="font-semibold text-[#0A1628]">{al.category}</p>
                                  <p className="text-slate-600">{al.explanation}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-display font-semibold text-base text-[#0A1628]">
                          All Assigned Patients ({filteredPatients.length})
                        </h2>
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Filter by name, ID, room..."
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div className="divide-y divide-slate-100">
                        {filteredPatients.map((pat) => (
                          <div
                            key={pat.id}
                            className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50"
                          >
                            <div>
                              <div className="flex items-center gap-2.5">
                                <span className="font-mono text-xs font-semibold text-emerald-700">
                                  {pat.patientCode}
                                </span>
                                <span className="text-slate-300">·</span>
                                <PatientStatusBadge status={pat.status} />
                              </div>
                              <p className="font-display font-semibold text-base text-[#0A1628] mt-1">
                                {pat.fullName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {pat.unit} · Room {pat.room} · Band {pat.wearableCode}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openPatientProfile(pat.id)}
                              className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-slate-800"
                            >
                              Open Patient Profile
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ALERT CENTRE */}
              {nav === 'alerts' && (
                <div className="space-y-5">
                  <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-semibold text-base text-[#0A1628]">
                        Clinical Alert Centre
                      </h2>
                      <p className="text-xs text-slate-500">
                        Alerts indicate patterns requiring human review—never automated psychiatric
                        diagnoses.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
                      {(['All', 'New', 'Acknowledged', 'Under Review', 'Resolved'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setAlertFilter(st)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                              alertFilter === st
                                ? 'bg-white text-[#0A1628] shadow-sm'
                                : 'text-slate-600 hover:text-[#0A1628]'
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {filteredAlerts.length === 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                      No alerts match the selected filter.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredAlerts.map((alert) => (
                        <div
                          key={alert.id}
                          className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="font-mono text-xs font-semibold text-[#0A1628]">
                                  {alert.patientCode}
                                </span>
                                <span className="text-slate-300">·</span>
                                <AlertPriorityLabel priority={alert.priority} />
                                <span className="text-slate-300">·</span>
                                <AlertStatusLabel status={alert.status} />
                              </div>
                              <h3 className="font-display font-bold text-lg text-[#0A1628] mt-1">
                                {alert.patientName} — {alert.category}
                              </h3>
                            </div>
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              {new Date(alert.triggerTimestamp).toLocaleString()}
                            </span>
                          </div>

                          <p className="text-sm text-slate-700 leading-relaxed">
                            {alert.explanation}
                          </p>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                            <div>
                              <span className="text-slate-500 block">Movement Index</span>
                              <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                                {alert.sensorIndicators.movementIndex}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Restlessness</span>
                              <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                                {alert.sensorIndicators.restlessnessScore} (Base{' '}
                                {alert.sensorIndicators.baselineRestlessness})
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Inactivity</span>
                              <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                                {alert.sensorIndicators.inactivityMinutes} min
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Assigned Nurse</span>
                              <span className="font-medium text-[#0A1628]">
                                {alert.assignedNurseName}
                              </span>
                            </div>
                          </div>

                          {alert.resolutionNotes && (
                            <div className="text-xs text-slate-600 bg-emerald-50/50 border border-emerald-200 rounded-lg p-3">
                              <strong className="text-emerald-900">Review Notes: </strong>
                              {alert.resolutionNotes}
                            </div>
                          )}

                          {/* Alert Action Trail */}
                          {alert.reviews && alert.reviews.length > 0 && (
                            <div className="pt-2 border-t border-slate-100 space-y-1">
                              <p className="text-[11px] font-semibold text-slate-500">
                                Review Audit Trail
                              </p>
                              {alert.reviews.map((rev) => (
                                <p key={rev.id} className="text-xs text-slate-600">
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {new Date(rev.timestamp).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>{' '}
                                  — <strong>{rev.actorName}</strong> moved {rev.fromStatus} →{' '}
                                  {rev.toStatus}: {rev.note}
                                </p>
                              ))}
                            </div>
                          )}

                          {/* Workflow Buttons */}
                          {alert.status !== 'Resolved' && (
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => openPatientProfile(alert.patientId)}
                                className="text-xs font-semibold text-[#0A1628] hover:text-emerald-700"
                              >
                                Inspect Patient Profile →
                              </button>
                              <div className="flex flex-wrap gap-2">
                                {alert.status === 'New' && (
                                  <button
                                    type="button"
                                    disabled={updatingAlertId === alert.id}
                                    onClick={() => handleAlertStatusUpdate(alert, 'Acknowledged')}
                                    className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0A1628]"
                                  >
                                    Acknowledge
                                  </button>
                                )}
                                {alert.status !== 'Under Review' && (
                                  <button
                                    type="button"
                                    disabled={updatingAlertId === alert.id}
                                    onClick={() => handleAlertStatusUpdate(alert, 'Under Review')}
                                    className="px-3.5 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-sky-900"
                                  >
                                    Mark Under Review
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResolvingAlert(alert);
                                    setResolutionNotes(alert.resolutionNotes || '');
                                  }}
                                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                  Resolve Alert
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* CHECK-INS LOG */}
              {nav === 'checkins' && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h2 className="font-display font-semibold text-base text-[#0A1628]">
                      Recent Patient Daily Check-ins
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {recentCheckIns.map((ci) => (
                      <div key={ci.id} className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-emerald-700">
                              {ci.patientCode}
                            </span>
                            <span className="font-semibold text-[#0A1628]">{ci.patientName}</span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-slate-700">Mood: {ci.mood}</span>
                          </div>
                          {ci.notes && <p className="text-sm text-slate-600 mt-1">{ci.notes}</p>}
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {new Date(ci.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* WEARABLES */}
              {nav === 'wearables' && (
                <WearableModule onNotify={onNotify} onDataChanged={loadOverview} />
              )}

              {/* AI PATTERN ANALYSIS */}
              {nav === 'ai' && (
                <AiAnalysisModule
                  patients={patients}
                  alerts={alerts}
                  onNotify={onNotify}
                  onRefresh={loadOverview}
                />
              )}

              {/* REPORTS */}
              {nav === 'reports' && <ReportsModule onNotify={onNotify} />}

              {/* PROFILE */}
              {nav === 'profile' && (
                <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-xl space-y-4">
                  <div className="flex items-center gap-4">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-[#0A1628] text-white font-bold text-xl flex items-center justify-center">
                        {user.fullName[0]}
                      </div>
                    )}
                    <div>
                      <h2 className="font-display font-bold text-xl text-[#0A1628]">
                        {user.fullName}
                      </h2>
                      <p className="text-xs text-emerald-700 font-semibold">
                        {user.title || 'Registered Nurse'}
                      </p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-slate-500 block">Assigned Care Unit</span>
                      <span className="font-semibold text-[#0A1628]">{user.unit}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Direct Phone</span>
                      <span className="font-semibold text-[#0A1628]">{user.phone}</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Resolve Alert Modal */}
      {resolvingAlert && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0A1628]">
                Resolve Pattern Alert
              </h3>
              <button
                type="button"
                onClick={() => setResolvingAlert(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Document your direct assessment or care outcome before resolving{' '}
              <strong>{resolvingAlert.category}</strong> for {resolvingAlert.patientName}.
            </p>
            <textarea
              rows={3}
              required
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="e.g., Rounded on resident in Room 308; settled comfortably after conversation..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolvingAlert(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resolutionNotes.trim().length < 3 || updatingAlertId === resolvingAlert.id}
                onClick={() => handleAlertStatusUpdate(resolvingAlert, 'Resolved', resolutionNotes)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm Resolution</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
