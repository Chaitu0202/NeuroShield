import { useEffect, useState } from 'react';
import {
  Activity,
  Battery,
  CheckCircle2,
  Cpu,
  Radio,
  RefreshCw,
  Sliders,
  Watch,
  WifiOff,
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
import type { PatientRecord, SensorReading, WearableDevice } from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { WearableStatusLabel } from './StatusIndicator.tsx';

interface WearableModuleProps {
  onNotify: (type: 'success' | 'error', message: string) => void;
  onDataChanged?: () => void;
}

export function WearableModule({ onNotify, onDataChanged }: WearableModuleProps) {
  const [wearables, setWearables] = useState<(WearableDevice & { patientCode?: string })[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    wearable: WearableDevice;
    patient: PatientRecord | null;
    readings: SensorReading[];
  } | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [simulating, setSimulating] = useState<string | null>(null);

  const loadWearables = async () => {
    setLoadingList(true);
    try {
      const data = await apiRequest<{ wearables: (WearableDevice & { patientCode?: string })[] }>(
        '/api/wearables'
      );
      setWearables(data.wearables);
      if (!selectedId && data.wearables.length > 0) {
        setSelectedId(data.wearables[0].id);
      }
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load wearables.');
    } finally {
      setLoadingList(false);
    }
  };

  const loadDetail = async (id: string) => {
    try {
      const data = await apiRequest<{
        wearable: WearableDevice;
        patient: PatientRecord | null;
        readings: SensorReading[];
      }>(`/api/wearables/${id}`);
      setDetail(data);
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load device telemetry.');
    }
  };

  useEffect(() => {
    loadWearables();
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    }
  }, [selectedId]);

  const handleSimulate = async (scenario: 'baseline' | 'restlessness' | 'inactivity' | 'disconnect') => {
    if (!selectedId) return;
    setSimulating(scenario);
    try {
      const res = await apiRequest<{
        reading: SensorReading;
        wearable: WearableDevice;
        alert: { category: string } | null;
      }>(`/api/wearables/${selectedId}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      await Promise.all([loadWearables(), loadDetail(selectedId)]);
      onDataChanged?.();
      if (res.alert) {
        onNotify('success', `Simulated "${res.alert.category}" trigger recorded for staff review.`);
      } else {
        onNotify('success', 'Baseline simulated telemetry reading recorded.');
      }
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setSimulating(null);
    }
  };

  const chartData = (detail?.readings || []).map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    movement: r.movementIndex,
    restlessness: r.restlessnessScore,
    inactivity: r.inactivityMinutes,
  }));

  return (
    <div className="space-y-6">
      {/* Simulation Mode Banner */}
      <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Sliders className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-teal-950">
            <p className="font-semibold">
              Hardware Integration &amp; Simulation Mode (Demo Telemetry Stream)
            </p>
            <p className="text-teal-800 mt-0.5">
              Physical wrist-worn hardware is not paired in this browser preview. Readings below are
              explicitly simulated through documented telemetry APIs.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            loadWearables();
            if (selectedId) loadDetail(selectedId);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-teal-300 text-xs font-semibold text-teal-900 hover:bg-teal-100/60 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Sync</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Device Fleet List */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#0A1628]">
              Assigned Wearable Bands
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {wearables.length} Devices
            </span>
          </div>

          {loadingList ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {wearables.map((w) => {
                const isSelected = w.id === selectedId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedId(w.id)}
                    className={`w-full text-left p-4 transition-colors flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-[#0A1628] text-white' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Watch
                          className={`w-4 h-4 ${isSelected ? 'text-emerald-300' : 'text-slate-500'}`}
                        />
                        <span className="font-mono font-semibold text-sm">{w.deviceCode}</span>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          isSelected ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {w.patientName} ({w.patientCode})
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                        {isSelected ? (
                          <span className="text-emerald-300 font-medium">{w.connectionStatus}</span>
                        ) : (
                          <WearableStatusLabel status={w.connectionStatus} />
                        )}
                        <span className={isSelected ? 'text-slate-400' : 'text-slate-400'}>·</span>
                        <span className={`font-mono tabular-nums ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {w.batteryPct}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Device Detail & Sensor Charts */}
        <div className="lg:col-span-8 space-y-6">
          {detail ? (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-display font-bold text-xl text-[#0A1628] font-mono">
                        {detail.wearable.deviceCode}
                      </h3>
                      <span className="text-xs text-slate-400">·</span>
                      <WearableStatusLabel status={detail.wearable.connectionStatus} />
                    </div>
                    <p className="text-sm text-slate-600 mt-1">
                      Assigned to <strong className="text-[#0A1628]">{detail.wearable.patientName}</strong>
                      {detail.patient ? ` · ${detail.patient.unit} · Room ${detail.patient.room}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="text-right">
                      <span className="text-slate-500 block">Battery</span>
                      <span className="font-mono font-semibold text-sm text-[#0A1628] tabular-nums inline-flex items-center gap-1">
                        <Battery className="w-4 h-4 text-emerald-600" />
                        {detail.wearable.batteryPct}%
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Last Sync</span>
                      <span className="font-mono font-semibold text-sm text-[#0A1628] tabular-nums">
                        {new Date(detail.wearable.lastSyncAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sensor Availability */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200">
                  {[
                    { label: 'Accelerometer', ok: detail.wearable.sensorAvailability.accelerometer },
                    { label: 'Motion Cadence', ok: detail.wearable.sensorAvailability.motionCadence },
                    { label: 'Inactivity Timer', ok: detail.wearable.sensorAvailability.inactivityTimer },
                    { label: 'Wear Detection', ok: detail.wearable.sensorAvailability.wearDetection },
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[11px] text-slate-500">{s.label}</p>
                      <p
                        className={`mt-1 text-xs font-semibold flex items-center gap-1 ${
                          s.ok ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {s.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <WifiOff className="w-3.5 h-3.5" />
                        )}
                        <span>{s.ok ? 'Available' : 'Offline'}</span>
                      </p>
                    </div>
                  ))}
                </div>

                {/* Interactive Simulation Controls */}
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Simulation Mode Controls (Generates Demo Telemetry &amp; Threshold Evaluation)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={Boolean(simulating)}
                      onClick={() => handleSimulate('baseline')}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0A1628] disabled:opacity-50"
                    >
                      {simulating === 'baseline' ? 'Simulating...' : 'Record Normal Reading'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(simulating)}
                      onClick={() => handleSimulate('restlessness')}
                      className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 disabled:opacity-50"
                    >
                      {simulating === 'restlessness' ? 'Simulating...' : 'Simulate Restlessness Spike'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(simulating)}
                      onClick={() => handleSimulate('inactivity')}
                      className="px-3 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-sky-900 disabled:opacity-50"
                    >
                      {simulating === 'inactivity' ? 'Simulating...' : 'Simulate Extended Inactivity'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(simulating)}
                      onClick={() => handleSimulate('disconnect')}
                      className="px-3 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-900 disabled:opacity-50"
                    >
                      {simulating === 'disconnect' ? 'Simulating...' : 'Simulate Disconnect'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sensor Telemetry Charts */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-display font-semibold text-base text-[#0A1628]">
                      Movement &amp; Restlessness Telemetry (Simulated Stream)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Tracks movement cadence index (0–100) and restlessness score relative to patient baseline.
                    </p>
                  </div>
                  <Activity className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="movementGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0D9488" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="restGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D97706" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#D97706" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="movement"
                        name="Movement Index"
                        stroke="#0D9488"
                        strokeWidth={2}
                        fill="url(#movementGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="restlessness"
                        name="Restlessness Indicator"
                        stroke="#D97706"
                        strokeWidth={2}
                        fill="url(#restGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Select a wearable band on the left to view telemetry and simulation controls.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
