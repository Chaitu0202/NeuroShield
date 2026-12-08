import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  WifiOff,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import type { AlertPriority, AlertStatus, PatientStatus, WearableConnectionStatus } from '../types.ts';

export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  const config: Record<
    PatientStatus,
    { text: string; colorClass: string; Icon: typeof CheckCircle2 }
  > = {
    Stable: {
      text: 'Stable',
      colorClass: 'text-emerald-700',
      Icon: CheckCircle2,
    },
    'Attention Required': {
      text: 'Attention Required',
      colorClass: 'text-amber-700',
      Icon: Clock,
    },
    'Alert Active': {
      text: 'Alert Active',
      colorClass: 'text-rose-700',
      Icon: AlertTriangle,
    },
    Offline: {
      text: 'Offline',
      colorClass: 'text-slate-500',
      Icon: WifiOff,
    },
  };
  const { text, colorClass, Icon } = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

export function AlertStatusLabel({ status }: { status: AlertStatus }) {
  const styles: Record<AlertStatus, { colorClass: string; Icon: typeof ShieldAlert }> = {
    New: { colorClass: 'text-rose-700', Icon: ShieldAlert },
    Acknowledged: { colorClass: 'text-amber-700', Icon: Clock },
    'Under Review': { colorClass: 'text-sky-700', Icon: Eye },
    Resolved: { colorClass: 'text-emerald-700', Icon: CheckCircle2 },
  };
  const { colorClass, Icon } = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function AlertPriorityLabel({ priority }: { priority: AlertPriority }) {
  const styles: Record<AlertPriority, string> = {
    High: 'text-rose-700 font-semibold',
    Medium: 'text-amber-700 font-semibold',
    Low: 'text-slate-600 font-medium',
  };
  return <span className={`text-xs whitespace-nowrap ${styles[priority]}`}>{priority} Priority</span>;
}

export function WearableStatusLabel({ status }: { status: WearableConnectionStatus }) {
  const map: Record<WearableConnectionStatus, string> = {
    Connected: 'text-emerald-700',
    Simulated: 'text-teal-700',
    Disconnected: 'text-rose-700',
  };
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${map[status]}`}>
      {status === 'Simulated' ? 'Simulated Stream' : status}
    </span>
  );
}
