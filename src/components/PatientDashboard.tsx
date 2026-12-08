import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  HeartHandshake,
  History,
  Home,
  LogOut,
  ShieldCheck,
  User,
  Users,
  Watch,
} from 'lucide-react';
import type {
  AppNotification,
  CheckInMood,
  DailyCheckIn,
  PatientRecord,
  UserProfile,
  WearableDevice,
} from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { PatientStatusBadge, WearableStatusLabel } from './StatusIndicator.tsx';

interface PatientDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type PatientTab = 'home' | 'history' | 'notifications' | 'profile';

const MOOD_OPTIONS: { value: CheckInMood; label: string; helper: string }[] = [
  { value: 'Great', label: 'Great', helper: 'Energized and steady' },
  { value: 'Good', label: 'Good', helper: 'Calm and comfortable' },
  { value: 'Okay', label: 'Okay', helper: 'Doing alright today' },
  { value: 'Not Good', label: 'Not Good', helper: 'Feeling unsettled' },
  { value: 'Bad', label: 'Bad', helper: 'Would appreciate support' },
];

export function PatientDashboard({ user, onLogout, onNotify }: PatientDashboardProps) {
  const [tab, setTab] = useState<PatientTab>('home');
  const [loading, setLoading] = useState(true);
  const [patient, setPatient] = useState<PatientRecord | null>(null);
  const [wearable, setWearable] = useState<WearableDevice | null>(null);
  const [assignedNurse, setAssignedNurse] = useState<{
    fullName: string;
    unit?: string;
    phone?: string;
  } | null>(null);
  const [checkIns, setCheckIns] = useState<DailyCheckIn[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [caregivers, setCaregivers] = useState<
    { id: string; name: string; relationship: string; authorizedScopes: string[] }[]
  >([]);

  const [selectedMood, setSelectedMood] = useState<CheckInMood | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const loadData = async () => {
    try {
      const data = await apiRequest<{
        patient: PatientRecord;
        wearable: WearableDevice | null;
        assignedNurse: { fullName: string; unit?: string; phone?: string } | null;
        checkIns: DailyCheckIn[];
        notifications: AppNotification[];
        caregivers: { id: string; name: string; relationship: string; authorizedScopes: string[] }[];
      }>('/api/patient/dashboard');
      setPatient(data.patient);
      setWearable(data.wearable);
      setAssignedNurse(data.assignedNurse);
      setCheckIns(data.checkIns);
      setNotifications(data.notifications);
      setCaregivers(data.caregivers);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmitCheckIn = async (skipped = false) => {
    if (!skipped && !selectedMood) {
      onNotify('error', 'Please select how you are feeling today, or tap Skip.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/patient/check-ins', {
        method: 'POST',
        body: JSON.stringify({
          mood: selectedMood,
          notes,
          skipped,
        }),
      });
      setSubmittedNotice(true);
      setSelectedMood(null);
      setNotes('');
      await loadData();
      onNotify(
        'success',
        skipped
          ? 'Daily check-in skipped for today.'
          : 'Check-in saved and shared with your care team.'
      );
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update notification.');
    }
  };

  const firstName = user.fullName.split(' ')[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1526] pb-20 md:pb-10">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <BrandLogo variant="light" size="sm" />

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'history', label: 'History' },
                { id: 'notifications', label: `Notifications (${unreadCount})` },
                { id: 'profile', label: 'Profile' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'border-emerald-600 text-[#0A1628] font-semibold'
                    : 'border-transparent hover:text-[#0A1628]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Open notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('profile')}
              className="inline-flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-[#0A1628] text-white text-xs font-semibold flex items-center justify-center">
                  {firstName[0]}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-[#0A1628]">
                {firstName}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
        ) : (
          <>
            {tab === 'home' && (
              <div className="space-y-6">
                {/* Welcome Banner */}
                <div className="bg-[#0A1628] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-emerald-300">
                      {patient?.unit || 'Supervised Wellness Care'} · {patient?.patientCode}
                    </p>
                    <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                      Hello, {firstName}.
                    </h1>
                    <p className="text-sm sm:text-base text-slate-300">
                      How are you feeling today? Your daily check-in helps your care team stay
                      connected.
                    </p>
                  </div>
                  {assignedNurse && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-xs space-y-1 shrink-0">
                      <p className="text-slate-400">Assigned Care Team Contact</p>
                      <p className="font-semibold text-white text-sm">{assignedNurse.fullName}</p>
                      <p className="text-emerald-300">{assignedNurse.unit}</p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Interactive Daily Check-in */}
                  <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display font-bold text-lg text-[#0A1628]">
                          Daily Check-in
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Select the option that best matches how you feel right now.
                        </p>
                      </div>
                      <HeartHandshake className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                    </div>

                    {submittedNotice && (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          Your check-in has been recorded and shared with your authorized care team.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                      {MOOD_OPTIONS.map((opt) => {
                        const active = selectedMood === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedMood(opt.value);
                              setSubmittedNotice(false);
                            }}
                            className={`p-3.5 rounded-xl border text-left sm:text-center transition-all min-h-[56px] ${
                              active
                                ? 'bg-[#0A1628] text-white border-[#0A1628] shadow-sm'
                                : 'bg-[#F9FBFD] text-[#0A1628] border-slate-200 hover:border-emerald-600/50'
                            }`}
                          >
                            <span className="block font-display font-semibold text-sm">
                              {opt.label}
                            </span>
                            <span
                              className={`block text-[11px] mt-0.5 ${
                                active ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {opt.helper}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div>
                      <label htmlFor="patient-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Optional notes for your care team
                      </label>
                      <textarea
                        id="patient-notes"
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Share how you slept, comfort level, or anything you would like your nurse to know..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmitCheckIn(true)}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[44px]"
                      >
                        Skip for Today
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmitCheckIn(false)}
                        className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-60 min-h-[44px]"
                      >
                        {submitting ? 'Saving...' : 'Submit Check-in'}
                      </button>
                    </div>
                  </section>

                  {/* Right Column: Health Status + Wearable + Caregiver Updates */}
                  <div className="lg:col-span-5 space-y-5">
                    {/* Health Status Card */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                          Current Safety-Support Status
                        </h2>
                        {patient && <PatientStatusBadge status={patient.status} />}
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Status indicators reflect check-in cadence and wearable connectivity for care
                        coordination. They are not medical diagnoses.
                      </p>
                      <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 block">Last Check-in</span>
                          <span className="font-medium text-[#0A1628] mt-0.5 block">
                            {patient?.lastCheckInAt
                              ? new Date(patient.lastCheckInAt).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Not yet logged'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Recent Mood</span>
                          <span className="font-medium text-[#0A1628] mt-0.5 block">
                            {checkIns[0]?.mood || '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Wearable Status Card */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Watch className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                            Wearable Band Status
                          </h2>
                        </div>
                        {wearable && <WearableStatusLabel status={wearable.connectionStatus} />}
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                        <div>
                          <span className="text-slate-500 block">Band ID</span>
                          <span className="font-mono font-semibold text-[#0A1628]">
                            {wearable?.deviceCode || 'Unassigned'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Battery</span>
                          <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                            {wearable ? `${wearable.batteryPct}%` : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Last Sync</span>
                          <span className="font-mono text-[#0A1628] tabular-nums">
                            {wearable
                              ? new Date(wearable.lastSyncAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Caregiver Updates */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <h2 className="font-display font-semibold text-sm text-[#0A1628]">
                          Caregiver Sharing
                        </h2>
                      </div>
                      {caregivers.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No external caregiver contacts are currently linked to your profile.
                        </p>
                      ) : (
                        caregivers.map((cg) => (
                          <div key={cg.id} className="text-xs text-slate-600 space-y-1">
                            <p className="font-semibold text-[#0A1628]">{cg.name}</p>
                            <p>{cg.relationship}</p>
                            <p className="text-emerald-700">
                              Authorized visibility: {cg.authorizedScopes.join(', ')}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'history' && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#0A1628]">
                      Personal Check-in &amp; Health History
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Your submitted daily wellness reflections and timestamps.
                    </p>
                  </div>
                  <Calendar className="w-5 h-5 text-slate-400" />
                </div>
                {checkIns.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No check-ins recorded yet. Return to Home to log today&apos;s check-in.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {checkIns.map((ci) => (
                      <div key={ci.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="font-display font-semibold text-sm text-[#0A1628]">
                            Feeling: {ci.mood}
                          </p>
                          {ci.notes && (
                            <p className="text-sm text-slate-600 mt-1">{ci.notes}</p>
                          )}
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                          {new Date(ci.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'notifications' && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg text-[#0A1628]">
                    Notifications &amp; Care Updates
                  </h2>
                  <span className="text-xs text-slate-500">{unreadCount} unread</span>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No notifications at this time.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-5 flex items-start justify-between gap-4 ${
                          n.read ? 'bg-white' : 'bg-emerald-50/40'
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="font-display font-semibold text-sm text-[#0A1628]">
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(n.id)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0A1628] hover:bg-slate-50 shrink-0"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'profile' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 max-w-2xl">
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
                      {firstName[0]}
                    </div>
                  )}
                  <div>
                    <h2 className="font-display font-bold text-xl text-[#0A1628]">
                      {user.fullName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {patient?.patientCode} · {user.email}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-sm">
                  <div>
                    <span className="text-xs text-slate-500 block">Care Unit &amp; Room</span>
                    <span className="font-medium text-[#0A1628]">
                      {patient?.unit} · Room {patient?.room}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Phone</span>
                    <span className="font-medium text-[#0A1628]">{user.phone}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Consent Status</span>
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <ShieldCheck className="w-4 h-4" />
                      Active &amp; Confirmed
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Assigned Nurse</span>
                    <span className="font-medium text-[#0A1628]">
                      {assignedNurse?.fullName || 'Care Team'}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  NeuroShield is a supervised safety-support tool. If you ever feel unsafe or need
                  immediate assistance, please notify your nursing team directly or press your room
                  call button.
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-sm font-semibold min-h-[44px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (4 destinations) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 h-16"
        aria-label="Patient mobile navigation"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'history', label: 'History', icon: History },
            { id: 'notifications', label: 'Alerts', icon: Bell },
            { id: 'profile', label: 'Profile', icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-emerald-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] mt-1">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
