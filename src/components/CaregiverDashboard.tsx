import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  HeartHandshake,
  Lock,
  LogOut,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { AppNotification, PatientStatus, UserProfile, WearableConnectionStatus } from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { PatientStatusBadge, WearableStatusLabel } from './StatusIndicator.tsx';

interface CaregiverDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

interface LinkedPatientView {
  relationship: string;
  authorizedScopes: string[];
  patientSummary: {
    fullName: string;
    unit: string;
    status: PatientStatus | 'Restricted';
    lastCheckInAt: string | null;
    wearableStatus: WearableConnectionStatus;
  };
  recentCheckIns: { id: string; mood: string; skipped: boolean; createdAt: string }[];
  authorizedAlerts: {
    id: string;
    category: string;
    status: string;
    triggerTimestamp: string;
    careTeamSummary: string;
  }[];
  designatedStaff: {
    fullName: string;
    title: string;
    unit: string;
    phone: string;
  } | null;
}

export function CaregiverDashboard({ user, onLogout, onNotify }: CaregiverDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [linkedPatients, setLinkedPatients] = useState<LinkedPatientView[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadData = async () => {
    try {
      const data = await apiRequest<{
        linkedPatients: LinkedPatientView[];
        notifications: AppNotification[];
      }>('/api/caregiver/dashboard');
      setLinkedPatients(data.linkedPatients);
      setNotifications(data.notifications);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load caregiver portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to mark notification read.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1526]">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo variant="light" size="sm" />
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-[#0A1628]">{user.fullName}</p>
              <p className="text-[11px] text-slate-500">Authorized Caregiver</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Explicit Scope & Consent Banner */}
        <div className="rounded-xl border border-emerald-200 bg-white p-4 sm:p-5 flex items-start gap-3">
          <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-slate-700">
            <p className="font-semibold text-[#0A1628]">
              Consent-Scoped Caregiver Visibility
            </p>
            <p className="text-slate-600 mt-0.5">
              You are viewing only summary updates and notifications explicitly authorized by the
              patient and care facility. Private clinical notes and raw sensor streams remain
              restricted to clinical staff.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : linkedPatients.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No patients are currently linked to your caregiver account.
          </div>
        ) : (
          linkedPatients.map((entry, index) => (
            <div key={index} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Patient Overview & Check-in Summaries */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-emerald-700">
                        {entry.relationship}
                      </p>
                      <h1 className="font-display font-bold text-2xl text-[#0A1628] mt-1">
                        {entry.patientSummary.fullName}
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">{entry.patientSummary.unit}</p>
                    </div>
                    {entry.patientSummary.status !== 'Restricted' && (
                      <PatientStatusBadge status={entry.patientSummary.status} />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">Wearable Connectivity</span>
                      <div className="mt-1">
                        <WearableStatusLabel status={entry.patientSummary.wearableStatus} />
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Last Check-in</span>
                      <span className="font-medium text-[#0A1628] mt-1 block">
                        {entry.patientSummary.lastCheckInAt
                          ? new Date(entry.patientSummary.lastCheckInAt).toLocaleString()
                          : 'No check-in logged yet'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Authorized Recent Check-in Summaries */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                      Authorized Daily Check-in Summaries
                    </h2>
                  </div>
                  {entry.recentCheckIns.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">
                      No check-in summaries available.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {entry.recentCheckIns.map((ci) => (
                        <div key={ci.id} className="px-6 py-3.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#0A1628]">
                            Reported Mood: {ci.mood}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {new Date(ci.createdAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Authorized Care Team Alert Notices */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                      Care Team Review Updates
                    </h2>
                  </div>
                  {entry.authorizedAlerts.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">
                      No recent care team alerts to report.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {entry.authorizedAlerts.map((alt) => (
                        <div key={alt.id} className="px-6 py-4 space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#0A1628]">{alt.category}</span>
                            <span className="font-mono text-slate-500">
                              {new Date(alt.triggerTimestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-slate-600">{alt.careTeamSummary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Designated Nurse Contact + Notifications */}
              <div className="lg:col-span-5 space-y-6">
                {entry.designatedStaff && (
                  <div className="bg-[#0A1628] text-white rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
                      <UserCheck className="w-4 h-4" />
                      <span>Designated Healthcare Contact</span>
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-lg">
                        {entry.designatedStaff.fullName}
                      </h2>
                      <p className="text-xs text-slate-300">
                        {entry.designatedStaff.title} · {entry.designatedStaff.unit}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Nursing Station Phone</span>
                      <span className="font-mono font-semibold text-emerald-300 inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5" />
                        {entry.designatedStaff.phone}
                      </span>
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-700" />
                      <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                        Authorized Notifications
                      </h2>
                    </div>
                    <span className="text-xs text-slate-500">
                      {notifications.filter((n) => !n.read).length} unread
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">No notifications yet.</div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-4 space-y-1.5 ${n.read ? 'bg-white' : 'bg-emerald-50/40'}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="font-semibold text-xs text-[#0A1628]">{n.title}</p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => handleMarkRead(n.id)}
                                className="text-[11px] font-semibold text-emerald-700 hover:underline shrink-0"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  );
}
