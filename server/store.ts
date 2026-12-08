import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AlertCategory,
  AlertPriority,
  AlertRecord,
  AlertReview,
  AppNotification,
  AuditLogEntry,
  CaregiverLink,
  DailyCheckIn,
  ObservationNote,
  PatientRecord,
  SensorReading,
  SystemSettings,
  UserProfile,
  WearableDevice,
} from '../src/types.ts';
import { hashPassword } from './auth.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface DemoRequestRecord {
  id: string;
  name: string;
  organization: string;
  email: string;
  roleTitle: string;
  message: string;
  createdAt: string;
}

export interface PasswordResetRecord {
  token: string;
  email: string;
  expiresAt: string;
  used: boolean;
}

export interface NeuroShieldDatabase {
  users: StoredUser[];
  patients: PatientRecord[];
  caregiverLinks: CaregiverLink[];
  wearables: WearableDevice[];
  sensorReadings: SensorReading[];
  dailyCheckIns: DailyCheckIn[];
  alerts: AlertRecord[];
  alertReviews: AlertReview[];
  observations: ObservationNote[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  settings: SystemSettings;
  demoRequests: DemoRequestRecord[];
  passwordResets: PasswordResetRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'neuroshield-db.json');

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function daysAgoIso(days: number, hourOffset = 9): string {
  const d = new Date(Date.now() - days * 24 * 3600 * 1000);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

function buildSeedDatabase(): NeuroShieldDatabase {
  const adminId = 'usr-admin-1';
  const nurse1Id = 'usr-nurse-1';
  const nurse2Id = 'usr-nurse-2';
  const patient1UserId = 'usr-pat-1';
  const patient2UserId = 'usr-pat-2';
  const patient3UserId = 'usr-pat-3';
  const patient4UserId = 'usr-pat-4';
  const caregiver1Id = 'usr-cg-1';

  const users: StoredUser[] = [
    {
      id: adminId,
      email: 'marcus.chen@neuroshield.demo',
      passwordHash: hashPassword('NeuroAdmin!2026'),
      role: 'admin',
      fullName: 'Dr. Marcus Chen',
      phone: '(555) 204-8100',
      title: 'Director of Clinical Operations',
      unit: 'Hospital Administration',
      avatarUrl: '/src/assets/images/avatar_admin_marcus_1796758149829.jpg',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(60),
    },
    {
      id: nurse1Id,
      email: 'elena.rostova@neuroshield.demo',
      passwordHash: hashPassword('NeuroNurse!2026'),
      role: 'nurse',
      fullName: 'Elena Rostova, RN',
      phone: '(555) 204-8142',
      title: 'Senior Psychiatric Nurse',
      unit: 'Ward 3B · Serenity Care',
      avatarUrl: '/src/assets/images/avatar_nurse_elena_1796758149177.jpg',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(45),
    },
    {
      id: nurse2Id,
      email: 'priya.nair@neuroshield.demo',
      passwordHash: hashPassword('NeuroNurse!2026'),
      role: 'nurse',
      fullName: 'Priya Nair, RN',
      phone: '(555) 204-8188',
      title: 'Clinical Safety Nurse',
      unit: 'Ward 2A · Stabilization',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(30),
    },
    {
      id: patient1UserId,
      email: 'sarah.jenkins@neuroshield.demo',
      passwordHash: hashPassword('NeuroPatient!2026'),
      role: 'patient',
      fullName: 'Sarah Jenkins',
      phone: '(555) 489-2310',
      dob: '1997-04-18',
      avatarUrl: '/src/assets/images/avatar_patient_sarah_1796758151123.jpg',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(14),
    },
    {
      id: patient2UserId,
      email: 'daniel.brooks@neuroshield.demo',
      passwordHash: hashPassword('NeuroPatient!2026'),
      role: 'patient',
      fullName: 'Daniel Brooks',
      phone: '(555) 489-7741',
      dob: '1988-09-02',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(12),
    },
    {
      id: patient3UserId,
      email: 'amara.okafor@neuroshield.demo',
      passwordHash: hashPassword('NeuroPatient!2026'),
      role: 'patient',
      fullName: 'Amara Okafor',
      phone: '(555) 489-5509',
      dob: '1993-11-24',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(10),
    },
    {
      id: patient4UserId,
      email: 'lucas.meyer@neuroshield.demo',
      passwordHash: hashPassword('NeuroPatient!2026'),
      role: 'patient',
      fullName: 'Lucas Meyer',
      phone: '(555) 489-9920',
      dob: '1979-02-14',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(9),
    },
    {
      id: caregiver1Id,
      email: 'david.jenkins@neuroshield.demo',
      passwordHash: hashPassword('NeuroCare!2026'),
      role: 'caregiver',
      fullName: 'David Jenkins',
      phone: '(555) 489-2311',
      title: 'Authorized Family Caregiver',
      active: true,
      consentAccepted: true,
      createdAt: daysAgoIso(14),
    },
  ];

  const patients: PatientRecord[] = [
    {
      id: 'pat-101',
      userId: patient1UserId,
      patientCode: 'NS-P101',
      fullName: 'Sarah Jenkins',
      email: 'sarah.jenkins@neuroshield.demo',
      phone: '(555) 489-2310',
      dob: '1997-04-18',
      unit: 'Ward 3B · Serenity Care',
      room: '304',
      assignedNurseId: nurse1Id,
      wearableId: 'dev-402',
      status: 'Stable',
      lastCheckInAt: hoursAgoIso(3),
      baselineRestlessness: 22,
      baselineInactivityMin: 45,
      active: true,
      consentAccepted: true,
    },
    {
      id: 'pat-102',
      userId: patient2UserId,
      patientCode: 'NS-P102',
      fullName: 'Daniel Brooks',
      email: 'daniel.brooks@neuroshield.demo',
      phone: '(555) 489-7741',
      dob: '1988-09-02',
      unit: 'Ward 3B · Serenity Care',
      room: '308',
      assignedNurseId: nurse1Id,
      wearableId: 'dev-409',
      status: 'Alert Active',
      lastCheckInAt: hoursAgoIso(7),
      baselineRestlessness: 25,
      baselineInactivityMin: 50,
      active: true,
      consentAccepted: true,
    },
    {
      id: 'pat-103',
      userId: patient3UserId,
      patientCode: 'NS-P103',
      fullName: 'Amara Okafor',
      email: 'amara.okafor@neuroshield.demo',
      phone: '(555) 489-5509',
      dob: '1993-11-24',
      unit: 'Ward 3B · Serenity Care',
      room: '311',
      assignedNurseId: nurse1Id,
      wearableId: 'dev-415',
      status: 'Attention Required',
      lastCheckInAt: hoursAgoIso(27),
      baselineRestlessness: 20,
      baselineInactivityMin: 40,
      active: true,
      consentAccepted: true,
    },
    {
      id: 'pat-104',
      userId: patient4UserId,
      patientCode: 'NS-P104',
      fullName: 'Lucas Meyer',
      email: 'lucas.meyer@neuroshield.demo',
      phone: '(555) 489-9920',
      dob: '1979-02-14',
      unit: 'Ward 2A · Stabilization',
      room: '205',
      assignedNurseId: nurse2Id,
      wearableId: 'dev-421',
      status: 'Offline',
      lastCheckInAt: hoursAgoIso(18),
      baselineRestlessness: 24,
      baselineInactivityMin: 55,
      active: true,
      consentAccepted: true,
    },
  ];

  const caregiverLinks: CaregiverLink[] = [
    {
      id: 'cg-link-1',
      caregiverUserId: caregiver1Id,
      patientId: 'pat-101',
      relationship: 'Spouse · Primary Authorized Contact',
      authorizedScopes: ['status', 'checkins', 'alerts'],
      active: true,
    },
  ];

  const wearables: WearableDevice[] = [
    {
      id: 'dev-402',
      deviceCode: 'NS-B402',
      patientId: 'pat-101',
      batteryPct: 86,
      connectionStatus: 'Simulated',
      firmwareVersion: '2.4.1-sim',
      lastSyncAt: hoursAgoIso(0.1),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: true,
        motionCadence: true,
        inactivityTimer: true,
        wearDetection: true,
      },
    },
    {
      id: 'dev-409',
      deviceCode: 'NS-B409',
      patientId: 'pat-102',
      batteryPct: 72,
      connectionStatus: 'Simulated',
      firmwareVersion: '2.4.1-sim',
      lastSyncAt: hoursAgoIso(0.05),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: true,
        motionCadence: true,
        inactivityTimer: true,
        wearDetection: true,
      },
    },
    {
      id: 'dev-415',
      deviceCode: 'NS-B415',
      patientId: 'pat-103',
      batteryPct: 64,
      connectionStatus: 'Simulated',
      firmwareVersion: '2.4.1-sim',
      lastSyncAt: hoursAgoIso(0.3),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: true,
        motionCadence: true,
        inactivityTimer: true,
        wearDetection: true,
      },
    },
    {
      id: 'dev-421',
      deviceCode: 'NS-B421',
      patientId: 'pat-104',
      batteryPct: 19,
      connectionStatus: 'Disconnected',
      firmwareVersion: '2.4.0-sim',
      lastSyncAt: hoursAgoIso(5.2),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: false,
        motionCadence: false,
        inactivityTimer: true,
        wearDetection: false,
      },
    },
  ];

  // Generate 12 readings per patient over the last 12 hours
  const sensorReadings: SensorReading[] = [];
  for (const pat of patients) {
    for (let h = 11; h >= 0; h--) {
      const isDanielAlert = pat.id === 'pat-102' && h <= 2;
      const isAmaraInactivity = pat.id === 'pat-103' && h <= 1;
      const isOffline = pat.id === 'pat-104' && h <= 4;
      if (isOffline) continue;

      sensorReadings.push({
        id: `sr-${pat.id}-${h}`,
        wearableId: pat.wearableId,
        patientId: pat.id,
        timestamp: hoursAgoIso(h),
        movementIndex: isDanielAlert ? 78 + (h % 3) * 4 : isAmaraInactivity ? 12 : 42 + ((h * 7) % 18),
        restlessnessScore: isDanielAlert ? 74 + (2 - h) * 5 : isAmaraInactivity ? 18 : 20 + ((h * 5) % 12),
        inactivityMinutes: isAmaraInactivity ? 135 : isDanielAlert ? 8 : 24 + ((h * 9) % 25),
        wearContact: true,
        isSimulated: true,
      });
    }
  }

  const dailyCheckIns: DailyCheckIn[] = [
    {
      id: 'ci-101-0',
      patientId: 'pat-101',
      mood: 'Good',
      notes: 'Slept more steadily last night and attended morning group session.',
      skipped: false,
      createdAt: hoursAgoIso(3),
    },
    {
      id: 'ci-101-1',
      patientId: 'pat-101',
      mood: 'Okay',
      notes: 'Mild afternoon fatigue after walking outdoors.',
      skipped: false,
      createdAt: daysAgoIso(1, 10),
    },
    {
      id: 'ci-101-2',
      patientId: 'pat-101',
      mood: 'Good',
      notes: 'Feeling calm after family call.',
      skipped: false,
      createdAt: daysAgoIso(2, 9),
    },
    {
      id: 'ci-101-3',
      patientId: 'pat-101',
      mood: 'Great',
      notes: 'Quiet evening, breathing exercises helped.',
      skipped: false,
      createdAt: daysAgoIso(3, 9),
    },
    {
      id: 'ci-102-0',
      patientId: 'pat-102',
      mood: 'Not Good',
      notes: 'Difficulty settling down around midnight.',
      skipped: false,
      createdAt: hoursAgoIso(7),
    },
    {
      id: 'ci-102-1',
      patientId: 'pat-102',
      mood: 'Okay',
      notes: 'Restless pacing earlier in the day.',
      skipped: false,
      createdAt: daysAgoIso(1, 11),
    },
    {
      id: 'ci-103-1',
      patientId: 'pat-103',
      mood: 'Okay',
      notes: 'Resting in room after lunch.',
      skipped: false,
      createdAt: hoursAgoIso(27),
    },
    {
      id: 'ci-104-1',
      patientId: 'pat-104',
      mood: 'Good',
      notes: 'Band felt slightly loose; requested strap check.',
      skipped: false,
      createdAt: hoursAgoIso(18),
    },
  ];

  const alerts: AlertRecord[] = [
    {
      id: 'alt-501',
      patientId: 'pat-102',
      patientCode: 'NS-P102',
      patientName: 'Daniel Brooks',
      wearableId: 'dev-409',
      category: 'Increased restlessness indicator',
      priority: 'High',
      status: 'New',
      triggerTimestamp: hoursAgoIso(0.5),
      sensorIndicators: {
        movementIndex: 82,
        restlessnessScore: 84,
        inactivityMinutes: 8,
        baselineRestlessness: 25,
      },
      explanation:
        'Movement activity and restlessness indicators have differed from the configured baseline (25 → 84) during the monitored period. A staff review is recommended.',
      assignedNurseId: nurse1Id,
      assignedNurseName: 'Elena Rostova, RN',
      acknowledgedBy: null,
      resolutionNotes: '',
      humanFeedback: null,
      updatedAt: hoursAgoIso(0.5),
    },
    {
      id: 'alt-502',
      patientId: 'pat-103',
      patientCode: 'NS-P103',
      patientName: 'Amara Okafor',
      wearableId: 'dev-415',
      category: 'Extended inactivity',
      priority: 'Medium',
      status: 'Under Review',
      triggerTimestamp: hoursAgoIso(1.5),
      sensorIndicators: {
        movementIndex: 12,
        restlessnessScore: 18,
        inactivityMinutes: 135,
        baselineRestlessness: 20,
      },
      explanation:
        'Extended low-movement interval (135 min) and missed daily check-in window (>24h) detected relative to configured thresholds. Nurse check-in recommended.',
      assignedNurseId: nurse1Id,
      assignedNurseName: 'Elena Rostova, RN',
      acknowledgedBy: 'Elena Rostova, RN',
      resolutionNotes: 'Rounding on Room 311 to verify comfort and check-in.',
      humanFeedback: 'helpful',
      updatedAt: hoursAgoIso(1.1),
    },
    {
      id: 'alt-503',
      patientId: 'pat-104',
      patientCode: 'NS-P104',
      patientName: 'Lucas Meyer',
      wearableId: 'dev-421',
      category: 'Wearable disconnected',
      priority: 'Medium',
      status: 'Acknowledged',
      triggerTimestamp: hoursAgoIso(5.0),
      sensorIndicators: {
        movementIndex: 0,
        restlessnessScore: 0,
        inactivityMinutes: 300,
        baselineRestlessness: 24,
      },
      explanation:
        'Wearable band NS-B421 has not synchronized within the configured connectivity window and battery is low (19%). Please inspect device fit and charging.',
      assignedNurseId: nurse2Id,
      assignedNurseName: 'Priya Nair, RN',
      acknowledgedBy: 'Priya Nair, RN',
      resolutionNotes: 'Replacement charging dock scheduled at nurse station.',
      humanFeedback: null,
      updatedAt: hoursAgoIso(4.2),
    },
    {
      id: 'alt-504',
      patientId: 'pat-101',
      patientCode: 'NS-P101',
      patientName: 'Sarah Jenkins',
      wearableId: 'dev-402',
      category: 'Unusual movement pattern',
      priority: 'Low',
      status: 'Resolved',
      triggerTimestamp: daysAgoIso(2, 22),
      sensorIndicators: {
        movementIndex: 61,
        restlessnessScore: 58,
        inactivityMinutes: 12,
        baselineRestlessness: 22,
      },
      explanation:
        'Brief evening movement elevation noted outside daytime baseline. Reviewed with patient during evening rounds.',
      assignedNurseId: nurse1Id,
      assignedNurseName: 'Elena Rostova, RN',
      acknowledgedBy: 'Elena Rostova, RN',
      resolutionNotes: 'Confirmed patient was completing evening stretching routine. Baseline stable.',
      humanFeedback: 'false_positive',
      updatedAt: daysAgoIso(2, 22),
    },
  ];

  const alertReviews: AlertReview[] = [
    {
      id: 'rev-1',
      alertId: 'alt-502',
      actorUserId: nurse1Id,
      actorName: 'Elena Rostova, RN',
      fromStatus: 'New',
      toStatus: 'Acknowledged',
      note: 'Reviewed telemetry timeline and missed check-in flag.',
      timestamp: hoursAgoIso(1.3),
    },
    {
      id: 'rev-2',
      alertId: 'alt-502',
      actorUserId: nurse1Id,
      actorName: 'Elena Rostova, RN',
      fromStatus: 'Acknowledged',
      toStatus: 'Under Review',
      note: 'Rounding on Room 311 to verify comfort and check-in.',
      timestamp: hoursAgoIso(1.1),
    },
    {
      id: 'rev-3',
      alertId: 'alt-504',
      actorUserId: nurse1Id,
      actorName: 'Elena Rostova, RN',
      fromStatus: 'Under Review',
      toStatus: 'Resolved',
      note: 'Confirmed patient was completing evening stretching routine. Baseline stable.',
      timestamp: daysAgoIso(2, 22),
    },
  ];

  const observations: ObservationNote[] = [
    {
      id: 'obs-1',
      patientId: 'pat-101',
      authorUserId: nurse1Id,
      authorName: 'Elena Rostova, RN',
      note: 'Morning check-in completed calmly. Patient engaged well in art therapy and wearable fit verified.',
      createdAt: hoursAgoIso(2.5),
    },
    {
      id: 'obs-2',
      patientId: 'pat-102',
      authorUserId: nurse1Id,
      authorName: 'Elena Rostova, RN',
      note: 'Patient reported difficulty resting overnight; increased observation cadence scheduled.',
      createdAt: hoursAgoIso(6.0),
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      recipientUserId: nurse1Id,
      title: 'Pattern Review Requested: Daniel Brooks',
      message: 'Restlessness indicator exceeded configured baseline on NS-B409.',
      category: 'alert',
      read: false,
      createdAt: hoursAgoIso(0.5),
    },
    {
      id: 'notif-2',
      recipientUserId: nurse1Id,
      title: 'Missed Check-in Window: Amara Okafor',
      message: 'Daily check-in has not been logged within the 24-hour window.',
      category: 'checkin',
      read: false,
      createdAt: hoursAgoIso(1.5),
    },
    {
      id: 'notif-3',
      recipientUserId: patient1UserId,
      title: 'Check-in Logged',
      message: 'Thank you for completing your daily wellness check-in. Your care team has received your update.',
      category: 'checkin',
      read: true,
      createdAt: hoursAgoIso(3),
    },
    {
      id: 'notif-4',
      recipientUserId: patient1UserId,
      title: 'Authorized Caregiver Sync',
      message: 'Your status summary remains shared with David Jenkins per your active consent settings.',
      category: 'system',
      read: false,
      createdAt: hoursAgoIso(12),
    },
    {
      id: 'notif-5',
      recipientUserId: caregiver1Id,
      title: 'Sarah Jenkins · Status Update',
      message: 'Sarah completed her daily check-in ("Good") and her wearable connection remains active.',
      category: 'checkin',
      read: false,
      createdAt: hoursAgoIso(3),
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-1',
      actorUserId: nurse1Id,
      actorName: 'Elena Rostova, RN',
      actorRole: 'nurse',
      action: 'ALERT_STATUS_UPDATED',
      targetType: 'alert',
      targetId: 'alt-502',
      details: 'Updated alert status from Acknowledged to Under Review for Amara Okafor.',
      timestamp: hoursAgoIso(1.1),
    },
    {
      id: 'aud-2',
      actorUserId: adminId,
      actorName: 'Dr. Marcus Chen',
      actorRole: 'admin',
      action: 'THRESHOLD_CONFIG_VERIFIED',
      targetType: 'settings',
      targetId: 'SJBC-01',
      details: 'Confirmed Ward 3B restlessness threshold at 65 and inactivity threshold at 120 minutes.',
      timestamp: daysAgoIso(1, 14),
    },
  ];

  const settings: SystemSettings = {
    hospitalName: 'Saint Jude Behavioral Care Center',
    facilityCode: 'SJBC-01 (Demo Facility)',
    supportPhone: '(555) 204-8000',
    restlessnessThreshold: 65,
    inactivityThresholdMinutes: 120,
    missedCheckInHours: 24,
    notifyCaregiversOnHighAlert: true,
    simulationDefault: true,
  };

  return {
    users,
    patients,
    caregiverLinks,
    wearables,
    sensorReadings,
    dailyCheckIns,
    alerts,
    alertReviews,
    observations,
    notifications,
    auditLogs,
    settings,
    demoRequests: [],
    passwordResets: [],
  };
}

class Store {
  private data: NeuroShieldDatabase;

  constructor() {
    this.data = this.load();
  }

  private load(): NeuroShieldDatabase {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as NeuroShieldDatabase;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.patients)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read existing store, initializing fresh demo database:', err);
    }
    const seed = buildSeedDatabase();
    this.persistData(seed);
    return seed;
  }

  private persistData(db: NeuroShieldDatabase): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }

  public save(): void {
    this.persistData(this.data);
  }

  public get db(): NeuroShieldDatabase {
    return this.data;
  }

  public addAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
    const record: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.data.auditLogs.unshift(record);
    if (this.data.auditLogs.length > 250) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 250);
    }
    return record;
  }

  public createAlertFromThreshold(params: {
    patient: PatientRecord;
    wearable: WearableDevice;
    category: AlertCategory;
    priority: AlertPriority;
    movementIndex: number;
    restlessnessScore: number;
    inactivityMinutes: number;
    explanation: string;
  }): AlertRecord {
    const nurse = this.data.users.find((u) => u.id === params.patient.assignedNurseId);
    const alert: AlertRecord = {
      id: `alt-${crypto.randomUUID().slice(0, 6)}`,
      patientId: params.patient.id,
      patientCode: params.patient.patientCode,
      patientName: params.patient.fullName,
      wearableId: params.wearable.id,
      category: params.category,
      priority: params.priority,
      status: 'New',
      triggerTimestamp: new Date().toISOString(),
      sensorIndicators: {
        movementIndex: params.movementIndex,
        restlessnessScore: params.restlessnessScore,
        inactivityMinutes: params.inactivityMinutes,
        baselineRestlessness: params.patient.baselineRestlessness,
      },
      explanation: params.explanation,
      assignedNurseId: params.patient.assignedNurseId,
      assignedNurseName: nurse?.fullName ?? 'Unassigned',
      acknowledgedBy: null,
      resolutionNotes: '',
      humanFeedback: null,
      updatedAt: new Date().toISOString(),
    };
    this.data.alerts.unshift(alert);
    params.patient.status = params.priority === 'High' ? 'Alert Active' : 'Attention Required';

    this.data.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      recipientUserId: params.patient.assignedNurseId,
      title: `${params.category}: ${params.patient.fullName}`,
      message: params.explanation,
      category: 'alert',
      read: false,
      createdAt: new Date().toISOString(),
    });

    if (params.priority === 'High' && this.data.settings.notifyCaregiversOnHighAlert) {
      const links = this.data.caregiverLinks.filter(
        (l) => l.patientId === params.patient.id && l.active && l.authorizedScopes.includes('alerts')
      );
      for (const link of links) {
        this.data.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          recipientUserId: link.caregiverUserId,
          title: `Care Team Review Initiated for ${params.patient.fullName}`,
          message: `Nursing staff received a safety-support notification (${params.category}) and are reviewing.`,
          category: 'alert',
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    return alert;
  }
}

export const store = new Store();
