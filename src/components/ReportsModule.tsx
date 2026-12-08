import { useEffect, useState } from 'react';
import { Download, Calendar } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api.ts';

interface AnalyticsPayload {
  datasetLabel: string;
  rangeDays: number;
  summary: {
    totalCheckIns: number;
    totalAlerts: number;
    resolvedAlerts: number;
    avgResolutionMinutes: number;
    activeWearables: number;
    totalWearables: number;
  };
  dailySeries: { day: string; completed: number; alerts: number }[];
  alertsByCategory: { category: string; count: number }[];
  connectivityBreakdown: { status: string; count: number }[];
}

const PIE_COLORS = ['#0D9488', '#059669', '#DC2626', '#D97706'];

export function ReportsModule({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error', message: string) => void;
}) {
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<AnalyticsPayload>(`/api/analytics?days=${days}`)
      .then((res) => setData(res))
      .catch((err: unknown) =>
        onNotify('error', err instanceof Error ? err.message : 'Unable to load analytics.')
      )
      .finally(() => setLoading(false));
  }, [days]);

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ['Date', 'Completed Check-ins', 'Generated Alerts'],
      ...data.dailySeries.map((r) => [r.day, String(r.completed), String(r.alerts)]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `neuroshield-analytics-${days}d.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', `Exported ${days}-day clinical analytics CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-xl border border-slate-200 p-4">
        <div>
          <h3 className="font-display font-semibold text-base text-[#0A1628]">
            Clinical Operations &amp; Safety Analytics
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {data?.datasetLabel || 'Demo Clinical Dataset'} · Computed from stored facility records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <Calendar className="w-3.5 h-3.5 text-slate-500 ml-2 mr-1" aria-hidden="true" />
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  days === d
                    ? 'bg-white text-[#0A1628] shadow-sm'
                    : 'text-slate-600 hover:text-[#0A1628]'
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Completed Check-ins', value: data.summary.totalCheckIns },
              { label: 'Alerts Triggered', value: data.summary.totalAlerts },
              {
                label: 'Avg Review Time',
                value: `${data.summary.avgResolutionMinutes} min`,
              },
              {
                label: 'Active Wearables',
                value: `${data.summary.activeWearables}/${data.summary.totalWearables}`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="mt-2 font-display font-bold text-2xl text-[#0A1628] tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Check-in vs Alerts Bar Chart */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <h4 className="font-display font-semibold text-sm text-[#0A1628] mb-4">
                Daily Check-ins &amp; Alert Frequency ({days} Days)
              </h4>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailySeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="completed" name="Check-ins" fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="alerts" name="Alerts" fill="#0A1628" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category & Connectivity Breakdown */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-6">
              <div>
                <h4 className="font-display font-semibold text-sm text-[#0A1628] mb-3">
                  Wearable Connectivity Status
                </h4>
                <div className="h-44 flex items-center">
                  <div className="w-1/2 h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.connectivityBreakdown}
                          dataKey="count"
                          nameKey="status"
                          innerRadius={36}
                          outerRadius={60}
                          paddingAngle={3}
                        >
                          {data.connectivityBreakdown.map((entry, index) => (
                            <Cell key={entry.status} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-1/2 space-y-2 text-xs">
                    {data.connectivityBreakdown.map((item, idx) => (
                      <div key={item.status} className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-slate-700">
                          <span
                            className="w-2.5 h-2.5 rounded-sm"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          {item.status}
                        </span>
                        <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <h4 className="font-display font-semibold text-sm text-[#0A1628] mb-2">
                  Alert Categories
                </h4>
                <div className="space-y-2 text-xs">
                  {data.alertsByCategory.length === 0 ? (
                    <p className="text-slate-500">No alerts recorded in this period.</p>
                  ) : (
                    data.alertsByCategory.map((cat) => (
                      <div key={cat.category} className="flex items-center justify-between">
                        <span className="text-slate-600">{cat.category}</span>
                        <span className="font-mono font-semibold text-[#0A1628] tabular-nums">
                          {cat.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
