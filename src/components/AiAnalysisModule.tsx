import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AiPatternAnalysisResult,
  AlertRecord,
  PatientRecord,
  SensorReading,
} from '../types.ts';
import { apiRequest } from '../lib/api.ts';
import { AlertPriorityLabel, AlertStatusLabel } from './StatusIndicator.tsx';

interface AiAnalysisModuleProps {
  patients: PatientRecord[];
  alerts: AlertRecord[];
  onNotify: (type: 'success' | 'error', message: string) => void;
  onRefresh: () => void;
}

export function AiAnalysisModule({
  patients,
  alerts,
  onNotify,
  onRefresh,
}: AiAnalysisModuleProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(patients[0]?.id || '');
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [aiResult, setAiResult] = useState<AiPatternAnalysisResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  useEffect(() => {
    if (!selectedPatientId) return;
    setAiResult(null);
    setAiError(null);
    apiRequest<{ readings: SensorReading[] }>(`/api/patients/${selectedPatientId}`)
      .then((res) => setReadings(res.readings))
      .catch(() => setReadings([]));
  }, [selectedPatientId]);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) || null;
  const patientAlerts = alerts.filter((a) => a.patientId === selectedPatientId);

  const handleGenerateSummary = async () => {
    if (!selectedPatientId) return;
    setGenerating(true);
    setAiError(null);
    try {
      const res = await apiRequest<{ analysis: AiPatternAnalysisResult }>('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({ patientId: selectedPatientId }),
      });
      setAiResult(res.analysis);
      onNotify('success', 'Explainable pattern summary generated for staff review.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI summary.';
      setAiError(msg);
      onNotify('error', msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleFeedback = async (
    alertId: string,
    feedback: 'helpful' | 'false_positive' | 'needs_calibration'
  ) => {
    try {
      await apiRequest(`/api/alerts/${alertId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      });
      onNotify('success', 'Clinical feedback recorded for threshold calibration.');
      onRefresh();
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to record feedback.');
    }
  };

  const chartData = readings.map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    restlessness: r.restlessnessScore,
    inactivity: r.inactivityMinutes,
  }));

  return (
    <div className="space-y-6">
      {/* Responsible AI Framing Notice */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0A1628] text-emerald-300 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-sm text-[#0A1628]">
              AI-Assisted Pattern Analysis (Safety-Support Only)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Highlights signal variations relative to configured patient baselines. Does not
              diagnose psychiatric conditions, predict intentions, or replace clinical judgment.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="ai-patient-select" className="sr-only">
            Select Patient
          </label>
          <select
            id="ai-patient-select"
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-emerald-600"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.patientCode})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerateSummary}
            disabled={generating || !selectedPatientId}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            <span>{generating ? 'Analyzing...' : 'Generate AI Pattern Summary'}</span>
          </button>
        </div>
      </div>

      {/* Live Gemini Summary Output */}
      {aiError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">AI Summary Unavailable</p>
            <p className="mt-0.5">{aiError}</p>
          </div>
        </div>
      )}

      {aiResult && (
        <div className="rounded-xl border border-emerald-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>Explainable Pattern Summary · {aiResult.patientName}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              Generated {new Date(aiResult.generatedAt).toLocaleTimeString()}
            </span>
          </div>
          <p className="text-sm text-[#0A1628] leading-relaxed">{aiResult.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-2">Observed Signal Indicators</p>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {aiResult.observedIndicators.map((ind, idx) => (
                  <li key={idx}>{ind}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200">
              <p className="text-xs font-semibold text-emerald-900 mb-1.5">
                Suggested Human Review Step
              </p>
              <p className="text-xs text-emerald-950 leading-relaxed">{aiResult.recommendedAction}</p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">
            {aiResult.disclaimer}
          </p>
        </div>
      )}

      {/* Baseline vs Pattern Variation Chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-semibold text-base text-[#0A1628]">
              Configured Baseline vs. Observed Restlessness Pattern
            </h4>
            <p className="text-xs text-slate-500">
              {selectedPatient
                ? `Configured patient baseline: ${selectedPatient.baselineRestlessness} · Facility alert threshold: 65`
                : 'Select a patient to inspect pattern variations.'}
            </p>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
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
              {selectedPatient && (
                <ReferenceLine
                  y={selectedPatient.baselineRestlessness}
                  stroke="#059669"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Baseline',
                    position: 'insideTopRight',
                    fill: '#059669',
                    fontSize: 11,
                  }}
                />
              )}
              <ReferenceLine
                y={65}
                stroke="#DC2626"
                strokeDasharray="3 3"
                label={{
                  value: 'Alert Threshold',
                  position: 'insideTopRight',
                  fill: '#DC2626',
                  fontSize: 11,
                }}
              />
              <Line
                type="monotone"
                dataKey="restlessness"
                name="Restlessness Indicator"
                stroke="#0A1628"
                strokeWidth={2.2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Explainable Alert Explanations & Human Feedback Loop */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h4 className="font-display font-semibold text-base text-[#0A1628]">
            Generated Alert Explanations &amp; Staff Feedback
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Record clinician feedback to evaluate whether pattern thresholds are appropriately tuned.
          </p>
        </div>

        {patientAlerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No pattern alerts recorded for this patient.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {patientAlerts.map((alert) => (
              <div key={alert.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-display font-semibold text-sm text-[#0A1628]">
                      {alert.category}
                    </span>
                    <span className="text-slate-300">·</span>
                    <AlertPriorityLabel priority={alert.priority} />
                    <span className="text-slate-300">·</span>
                    <AlertStatusLabel status={alert.status} />
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {new Date(alert.triggerTimestamp).toLocaleString()}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{alert.explanation}</p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="font-mono text-xs text-slate-500 tabular-nums">
                    Restlessness: {alert.sensorIndicators.restlessnessScore} (Baseline{' '}
                    {alert.sensorIndicators.baselineRestlessness}) · Inactivity:{' '}
                    {alert.sensorIndicators.inactivityMinutes} min
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Staff feedback:</span>
                    <button
                      type="button"
                      onClick={() => handleFeedback(alert.id, 'helpful')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                        alert.humanFeedback === 'helpful'
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span>Helpful</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFeedback(alert.id, 'false_positive')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                        alert.humanFeedback === 'false_positive'
                          ? 'bg-amber-50 border-amber-400 text-amber-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <ThumbsDown className="w-3 h-3" />
                      <span>False Positive</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFeedback(alert.id, 'needs_calibration')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                        alert.humanFeedback === 'needs_calibration'
                          ? 'bg-sky-50 border-sky-400 text-sky-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>Tune Threshold</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
