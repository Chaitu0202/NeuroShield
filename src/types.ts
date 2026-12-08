export type UserRole = 'admin' | 'nurse' | 'patient' | 'caregiver';

export type PatientStatus = 'Stable' | 'Attention Required' | 'Alert Active' | 'Offline';

export type CheckInMood = 'Great' | 'Good' | 'Okay' | 'Not Good' | 'Bad';

export type AlertCategory =
  | 'Unusual movement pattern'
  | 'Increased restlessness indicator'
  | 'Extended inactivity'
  | 'Wearable disconnected'
  | 'Missed daily check-in';

export type AlertPriority = 'High' | 'Medium' | 'Low';

export type AlertStatus = 'New' | 'Acknowledged' | 'Under Review' | 'Resolved';

export type WearableConnectionStatus = 'Connected' | 'Simulated' | 'Disconnected';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  phone: string;
  dob?: string;
  title?: string;
  unit?: string;
  avatarUrl?: string;
  active: boolean;
  consentAccepted: boolean;
  createdAt: string;
}

export interface PatientRecord {
  id: string;
  userId: string;
  patientCode: string;
  fullName: string;
  email: string;
  phone: string;
  dob: string;
  unit: string;
  room: string;
  assignedNurseId: string;
  assignedNurseName?: string;
  wearableId: string;
  wearableCode?: string;
  wearableConnection?: WearableConnectionStatus;
  wearableBattery?: number;
  status: PatientStatus;
  lastCheckInAt: string | null;
  lastCheckInMood?: CheckInMood | 'Skipped' | null;
  baselineRestlessness: number;
  baselineInactivityMin: number;
  active: boolean;
  consentAccepted: boolean;
}

export interface CaregiverLink {
  id: string;
  caregiverUserId: string;
  patientId: string;
  relationship: string;
  authorizedScopes: ('status' | 'checkins' | 'alerts')[];
  active: boolean;
}

export interface WearableDevice {
  id: string;
  deviceCode: string;
  patientId: string | null;
  patientName?: string;
  batteryPct: number;
  connectionStatus: WearableConnectionStatus;
  firmwareVersion: string;
  lastSyncAt: string;
  simulationMode: boolean;
  sensorAvailability: {
    accelerometer: boolean;
    motionCadence: boolean;
    inactivityTimer: boolean;
    wearDetection: boolean;
  };
}

export interface SensorReading {
  id: string;
  wearableId: string;
  patientId: string;
  timestamp: string;
  movementIndex: number;
  restlessnessScore: number;
  inactivityMinutes: number;
  wearContact: boolean;
  isSimulated: boolean;
}

export interface DailyCheckIn {
  id: string;
  patientId: string;
  mood: CheckInMood | 'Skipped';
  notes: string;
  skipped: boolean;
  createdAt: string;
}

export interface AlertReview {
  id: string;
  alertId: string;
  actorUserId: string;
  actorName: string;
  fromStatus: AlertStatus;
  toStatus: AlertStatus;
  note: string;
  timestamp: string;
}

export interface AlertRecord {
  id: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  wearableId: string;
  category: AlertCategory;
  priority: AlertPriority;
  status: AlertStatus;
  triggerTimestamp: string;
  sensorIndicators: {
    movementIndex: number;
    restlessnessScore: number;
    inactivityMinutes: number;
    baselineRestlessness: number;
  };
  explanation: string;
  assignedNurseId: string;
  assignedNurseName: string;
  acknowledgedBy: string | null;
  resolutionNotes: string;
  humanFeedback?: 'helpful' | 'false_positive' | 'needs_calibration' | null;
  updatedAt: string;
  reviews?: AlertReview[];
}

export interface ObservationNote {
  id: string;
  patientId: string;
  authorUserId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientUserId: string;
  title: string;
  message: string;
  category: 'alert' | 'checkin' | 'wearable' | 'system';
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface SystemSettings {
  hospitalName: string;
  facilityCode: string;
  supportPhone: string;
  restlessnessThreshold: number;
  inactivityThresholdMinutes: number;
  missedCheckInHours: number;
  notifyCaregiversOnHighAlert: boolean;
  simulationDefault: boolean;
}

export interface AiPatternAnalysisResult {
  patientId: string;
  patientName: string;
  generatedAt: string;
  model: string;
  summary: string;
  observedIndicators: string[];
  recommendedAction: string;
  disclaimer: string;
}
