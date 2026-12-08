import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AlertStatus,
  CheckInMood,
  PatientRecord,
  PatientStatus,
  UserRole,
} from './src/types.ts';
import {
  hashPassword,
  requireAuth,
  requireRole,
  revokeToken,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { store, type StoredUser } from './server/store.ts';
import { analyzePatientPatterns } from './server/ai.ts';

function sanitizeUser(user: StoredUser) {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

function enrichPatient(pat: PatientRecord) {
  const nurse = store.db.users.find((u) => u.id === pat.assignedNurseId);
  const wearable = store.db.wearables.find((w) => w.id === pat.wearableId);
  const latestCheckIn = store.db.dailyCheckIns
    .filter((c) => c.patientId === pat.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  return {
    ...pat,
    assignedNurseName: nurse?.fullName ?? 'Unassigned',
    wearableCode: wearable?.deviceCode ?? 'Unassigned',
    wearableConnection: wearable?.connectionStatus ?? 'Disconnected',
    wearableBattery: wearable?.batteryPct ?? 0,
    lastCheckInMood: latestCheckIn ? latestCheckIn.mood : null,
  };
}

function canAccessPatient(user: { userId: string; role: UserRole }, patient: PatientRecord): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'nurse') return patient.assignedNurseId === user.userId;
  if (user.role === 'patient') return patient.userId === user.userId;
  return false;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'neuroshield-api' });
  });

  // Public demo request form
  app.post('/api/demo-requests', (req, res) => {
    const { name, organization, email, roleTitle, message } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof organization !== 'string' ||
      !organization.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      res.status(400).json({ error: 'Please provide your name, healthcare organization, and a valid work email.' });
      return;
    }

    const record = {
      id: `demo-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim().slice(0, 120),
      organization: organization.trim().slice(0, 160),
      email: email.trim().toLowerCase().slice(0, 160),
      roleTitle: typeof roleTitle === 'string' ? roleTitle.trim().slice(0, 120) : '',
      message: typeof message === 'string' ? message.trim().slice(0, 1000) : '',
      createdAt: new Date().toISOString(),
    };

    store.db.demoRequests.unshift(record);
    store.save();
    res.status(201).json({ ok: true, id: record.id });
  });

  // Authentication: Role-aware Login
  app.post('/api/auth/login', (req, res) => {
    const { email, password, role, rememberMe } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email address and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = store.db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (!user.active) {
      res.status(403).json({ error: 'This account has been deactivated. Contact Hospital Administration.' });
      return;
    }

    if (role && user.role !== role) {
      const roleLabels: Record<UserRole, string> = {
        admin: 'Hospital Management',
        nurse: 'Healthcare Professional',
        patient: 'Patient',
        caregiver: 'Caregiver',
      };
      res.status(403).json({
        error: `This account belongs to the ${roleLabels[user.role]} portal. Please switch access categories.`,
      });
      return;
    }

    const token = signToken({ id: user.id, email: user.email, role: user.role }, Boolean(rememberMe));
    store.addAudit({
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'USER_SIGN_IN',
      targetType: 'session',
      targetId: user.id,
      details: `Signed in via ${user.role} portal.`,
    });
    store.save();

    res.json({ token, user: sanitizeUser(user) });
  });

  // Patient self-registration
  app.post('/api/auth/register-patient', (req, res) => {
    const { fullName, email, phone, dob, password, consentAccepted } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof phone !== 'string' ||
      phone.trim().length < 7 ||
      typeof dob !== 'string' ||
      !dob.trim() ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      res.status(400).json({ error: 'Please complete all required fields with a password of at least 8 characters.' });
      return;
    }

    if (consentAccepted !== true) {
      res.status(400).json({ error: 'Consent acknowledgement is required before creating a patient account.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (store.db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const userId = `usr-pat-${crypto.randomUUID().slice(0, 6)}`;
    const patientId = `pat-${crypto.randomUUID().slice(0, 6)}`;
    const wearableId = `dev-${crypto.randomUUID().slice(0, 6)}`;
    const patientNumber = 105 + store.db.patients.length;
    const defaultNurse = store.db.users.find((u) => u.role === 'nurse' && u.active);

    const newUser: StoredUser = {
      id: userId,
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role: 'patient',
      fullName: fullName.trim().slice(0, 120),
      phone: phone.trim().slice(0, 40),
      dob: dob.trim().slice(0, 20),
      active: true,
      consentAccepted: true,
      createdAt: new Date().toISOString(),
    };

    const newWearable = {
      id: wearableId,
      deviceCode: `NS-B${430 + store.db.wearables.length}`,
      patientId,
      batteryPct: 100,
      connectionStatus: 'Simulated' as const,
      firmwareVersion: '2.4.1-sim',
      lastSyncAt: new Date().toISOString(),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: true,
        motionCadence: true,
        inactivityTimer: true,
        wearDetection: true,
      },
    };

    const newPatient: PatientRecord = {
      id: patientId,
      userId,
      patientCode: `NS-P${patientNumber}`,
      fullName: newUser.fullName,
      email: normalizedEmail,
      phone: newUser.phone,
      dob: newUser.dob || dob.trim(),
      unit: 'Ward 3B · Serenity Care',
      room: `${312 + store.db.patients.length}`,
      assignedNurseId: defaultNurse?.id ?? '',
      wearableId,
      status: 'Stable',
      lastCheckInAt: null,
      baselineRestlessness: 22,
      baselineInactivityMin: 45,
      active: true,
      consentAccepted: true,
    };

    store.db.users.push(newUser);
    store.db.wearables.push(newWearable);
    store.db.patients.push(newPatient);
    store.db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      recipientUserId: userId,
      title: 'Welcome to NeuroShield',
      message: 'Your patient account is active. You can submit your first daily check-in at any time.',
      category: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    });

    store.addAudit({
      actorUserId: userId,
      actorName: newUser.fullName,
      actorRole: 'patient',
      action: 'PATIENT_REGISTERED',
      targetType: 'patient',
      targetId: patientId,
      details: `Self-registered patient account ${newPatient.patientCode} with consent confirmed.`,
    });
    store.save();

    const token = signToken({ id: newUser.id, email: newUser.email, role: newUser.role }, false);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  // Password recovery request
  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = store.db.users.find((u) => u.email.toLowerCase() === normalizedEmail);

    // Always generate a verification code when user exists; return consistent UX
    if (user) {
      const token = String(crypto.randomInt(100000, 999999));
      store.db.passwordResets.push({
        token,
        email: normalizedEmail,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        used: false,
      });
      store.addAudit({
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'PASSWORD_RESET_REQUESTED',
        targetType: 'user',
        targetId: user.id,
        details: 'Generated 15-minute password verification code.',
      });
      store.save();
      res.json({
        ok: true,
        message: 'A 6-digit verification code has been issued for your account.',
        demoVerificationCode: token,
      });
      return;
    }

    res.json({
      ok: true,
      message: 'If an account matches that email, a 6-digit verification code has been issued.',
    });
  });

  // Complete password reset
  app.post('/api/auth/reset-password', (req, res) => {
    const { email, token, newPassword } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof token !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      res.status(400).json({ error: 'Valid email, verification code, and password (8+ chars) are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const resetEntry = store.db.passwordResets.find(
      (r) =>
        r.email === normalizedEmail &&
        r.token === token.trim() &&
        !r.used &&
        new Date(r.expiresAt).getTime() > Date.now()
    );

    if (!resetEntry) {
      res.status(400).json({ error: 'Verification code is invalid or has expired.' });
      return;
    }

    const user = store.db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    user.passwordHash = hashPassword(newPassword);
    resetEntry.used = true;
    store.addAudit({
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      targetType: 'user',
      targetId: user.id,
      details: 'Password updated via reset verification code.',
    });
    store.save();
    res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.rawToken) {
      revokeToken(req.rawToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = store.db.users.find((u) => u.id === req.authUser!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // Notifications (scoped to current user)
  app.patch('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    const uid = req.authUser!.userId;
    for (const n of store.db.notifications) {
      if (n.recipientUserId === uid) n.read = true;
    }
    store.save();
    res.json({ ok: true });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const notif = store.db.notifications.find(
      (n) => n.id === req.params.id && n.recipientUserId === req.authUser!.userId
    );
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.read = true;
    store.save();
    res.json({ notification: notif });
  });

  // ================= PATIENT PORTAL =================
  app.get('/api/patient/dashboard', requireAuth, requireRole('patient'), (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.userId;
    const patient = store.db.patients.find((p) => p.userId === userId);
    if (!patient) {
      res.status(404).json({ error: 'Patient profile not found.' });
      return;
    }

    const wearable = store.db.wearables.find((w) => w.id === patient.wearableId) ?? null;
    const nurse = store.db.users.find((u) => u.id === patient.assignedNurseId);
    const checkIns = store.db.dailyCheckIns
      .filter((c) => c.patientId === patient.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const notifications = store.db.notifications
      .filter((n) => n.recipientUserId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const caregivers = store.db.caregiverLinks
      .filter((l) => l.patientId === patient.id && l.active)
      .map((l) => {
        const cgUser = store.db.users.find((u) => u.id === l.caregiverUserId);
        return {
          id: l.id,
          name: cgUser?.fullName ?? 'Authorized Caregiver',
          relationship: l.relationship,
          authorizedScopes: l.authorizedScopes,
        };
      });

    res.json({
      patient: enrichPatient(patient),
      wearable,
      assignedNurse: nurse ? { fullName: nurse.fullName, unit: nurse.unit, phone: nurse.phone } : null,
      checkIns,
      notifications,
      caregivers,
    });
  });

  app.post('/api/patient/check-ins', requireAuth, requireRole('patient'), (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.userId;
    const patient = store.db.patients.find((p) => p.userId === userId);
    if (!patient) {
      res.status(404).json({ error: 'Patient profile not found.' });
      return;
    }

    const { mood, notes, skipped } = req.body ?? {};
    const validMoods: CheckInMood[] = ['Great', 'Good', 'Okay', 'Not Good', 'Bad'];
    const isSkipped = Boolean(skipped);

    if (!isSkipped && !validMoods.includes(mood)) {
      res.status(400).json({ error: 'Please select how you are feeling today or choose Skip.' });
      return;
    }

    const now = new Date().toISOString();
    const checkIn = {
      id: `ci-${crypto.randomUUID().slice(0, 8)}`,
      patientId: patient.id,
      mood: isSkipped ? ('Skipped' as const) : (mood as CheckInMood),
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
      skipped: isSkipped,
      createdAt: now,
    };

    store.db.dailyCheckIns.unshift(checkIn);
    patient.lastCheckInAt = now;

    if (!isSkipped && (mood === 'Not Good' || mood === 'Bad')) {
      patient.status = 'Attention Required';
      if (patient.assignedNurseId) {
        store.db.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          recipientUserId: patient.assignedNurseId,
          title: `Check-in Follow-up: ${patient.fullName}`,
          message: `${patient.fullName} reported feeling "${mood}" during their daily check-in.`,
          category: 'checkin',
          read: false,
          createdAt: now,
        });
      }
    } else if (!isSkipped && patient.status !== 'Alert Active') {
      patient.status = 'Stable';
    }

    // Notify authorized caregiver
    const links = store.db.caregiverLinks.filter(
      (l) => l.patientId === patient.id && l.active && l.authorizedScopes.includes('checkins')
    );
    for (const link of links) {
      store.db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        recipientUserId: link.caregiverUserId,
        title: `${patient.fullName} · Daily Check-in`,
        message: isSkipped
          ? `${patient.fullName} opted to skip today's check-in.`
          : `${patient.fullName} completed a daily check-in ("${mood}").`,
        category: 'checkin',
        read: false,
        createdAt: now,
      });
    }

    store.addAudit({
      actorUserId: userId,
      actorName: patient.fullName,
      actorRole: 'patient',
      action: isSkipped ? 'CHECKIN_SKIPPED' : 'CHECKIN_SUBMITTED',
      targetType: 'checkin',
      targetId: checkIn.id,
      details: isSkipped ? 'Patient skipped daily check-in.' : `Patient submitted check-in (${mood}).`,
    });
    store.save();

    res.status(201).json({ checkIn, patient: enrichPatient(patient) });
  });

  // ================= CAREGIVER PORTAL =================
  app.get('/api/caregiver/dashboard', requireAuth, requireRole('caregiver'), (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.userId;
    const links = store.db.caregiverLinks.filter((l) => l.caregiverUserId === userId && l.active);

    const linkedPatients = links
      .map((link) => {
        const patient = store.db.patients.find((p) => p.id === link.patientId);
        if (!patient) return null;
        const nurse = store.db.users.find((u) => u.id === patient.assignedNurseId);
        const wearable = store.db.wearables.find((w) => w.id === patient.wearableId);
        const checkIns = link.authorizedScopes.includes('checkins')
          ? store.db.dailyCheckIns
              .filter((c) => c.patientId === patient.id)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .slice(0, 5)
              .map((c) => ({ id: c.id, mood: c.mood, skipped: c.skipped, createdAt: c.createdAt }))
          : [];
        const alertUpdates = link.authorizedScopes.includes('alerts')
          ? store.db.alerts
              .filter((a) => a.patientId === patient.id)
              .slice(0, 4)
              .map((a) => ({
                id: a.id,
                category: a.category,
                status: a.status,
                triggerTimestamp: a.triggerTimestamp,
                careTeamSummary:
                  a.status === 'Resolved'
                    ? 'Reviewed and resolved by assigned nursing team.'
                    : 'Assigned healthcare staff notified and monitoring.',
              }))
          : [];

        return {
          relationship: link.relationship,
          authorizedScopes: link.authorizedScopes,
          patientSummary: {
            fullName: patient.fullName,
            unit: patient.unit,
            status: link.authorizedScopes.includes('status') ? patient.status : 'Restricted',
            lastCheckInAt: patient.lastCheckInAt,
            wearableStatus: wearable?.connectionStatus ?? 'Disconnected',
          },
          recentCheckIns: checkIns,
          authorizedAlerts: alertUpdates,
          designatedStaff: nurse
            ? {
                fullName: nurse.fullName,
                title: nurse.title ?? 'Assigned Nurse',
                unit: nurse.unit ?? patient.unit,
                phone: store.db.settings.supportPhone,
              }
            : null,
        };
      })
      .filter(Boolean);

    const notifications = store.db.notifications
      .filter((n) => n.recipientUserId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ linkedPatients, notifications });
  });

  // ================= NURSE & ADMIN CLINICAL ENDPOINTS =================
  app.get('/api/nurse/overview', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const patients = store.db.patients.filter((p) => canAccessPatient(authUser, p));
    const patientIds = new Set(patients.map((p) => p.id));

    const alerts = store.db.alerts
      .filter((a) => patientIds.has(a.patientId))
      .sort((a, b) => b.triggerTimestamp.localeCompare(a.triggerTimestamp))
      .map((a) => ({
        ...a,
        reviews: store.db.alertReviews.filter((r) => r.alertId === a.id),
      }));

    const checkIns = store.db.dailyCheckIns
      .filter((c) => patientIds.has(c.patientId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const completedCheckInsToday = checkIns.filter(
      (c) => !c.skipped && new Date(c.createdAt).getTime() >= todayStart.getTime()
    ).length;

    const notifications = store.db.notifications
      .filter((n) => n.recipientUserId === authUser.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      stats: {
        totalAssignedPatients: patients.length,
        activeAlerts: alerts.filter((a) => a.status === 'New' || a.status === 'Acknowledged').length,
        pendingReviews: alerts.filter((a) => a.status !== 'Resolved').length,
        completedCheckIns: completedCheckInsToday || checkIns.filter((c) => !c.skipped).length,
      },
      patients: patients.map(enrichPatient),
      alerts,
      recentCheckIns: checkIns.slice(0, 20).map((c) => {
        const pat = patients.find((p) => p.id === c.patientId);
        return { ...c, patientName: pat?.fullName ?? '', patientCode: pat?.patientCode ?? '' };
      }),
      notifications,
    });
  });

  // Patient Detail (RBAC enforced)
  app.get('/api/patients/:id', requireAuth, requireRole('nurse', 'admin', 'patient'), (req: AuthenticatedRequest, res) => {
    const patient = store.db.patients.find((p) => p.id === req.params.id);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }
    if (!canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied: patient is not assigned to your care roster.' });
      return;
    }

    const wearable = store.db.wearables.find((w) => w.id === patient.wearableId) ?? null;
    const readings = store.db.sensorReadings
      .filter((r) => r.patientId === patient.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const checkIns = store.db.dailyCheckIns
      .filter((c) => c.patientId === patient.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const alerts = store.db.alerts
      .filter((a) => a.patientId === patient.id)
      .sort((a, b) => b.triggerTimestamp.localeCompare(a.triggerTimestamp))
      .map((a) => ({
        ...a,
        reviews: store.db.alertReviews.filter((r) => r.alertId === a.id),
      }));
    const observations = store.db.observations
      .filter((o) => o.patientId === patient.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      patient: enrichPatient(patient),
      wearable,
      readings,
      checkIns,
      alerts,
      observations,
    });
  });

  // Nurse / Admin Observation Note
  app.post('/api/patients/:id/observations', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const patient = store.db.patients.find((p) => p.id === req.params.id);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }
    if (!canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied: cannot document observations for unassigned patient.' });
      return;
    }

    const { note } = req.body ?? {};
    if (typeof note !== 'string' || note.trim().length < 3) {
      res.status(400).json({ error: 'Observation note must be at least 3 characters.' });
      return;
    }

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    const observation = {
      id: `obs-${crypto.randomUUID().slice(0, 8)}`,
      patientId: patient.id,
      authorUserId: req.authUser!.userId,
      authorName: actor?.fullName ?? req.authUser!.email,
      note: note.trim().slice(0, 1200),
      createdAt: new Date().toISOString(),
    };

    store.db.observations.unshift(observation);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: observation.authorName,
      actorRole: req.authUser!.role,
      action: 'OBSERVATION_RECORDED',
      targetType: 'patient',
      targetId: patient.id,
      details: `Recorded clinical observation for ${patient.patientCode}.`,
    });
    store.save();
    res.status(201).json({ observation });
  });

  // Alert Update & Audit Trail
  app.patch('/api/alerts/:id', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const alert = store.db.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const patient = store.db.patients.find((p) => p.id === alert.patientId);
    if (!patient || !canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied for this patient alert.' });
      return;
    }

    const { status, resolutionNotes } = req.body ?? {};
    const validStatuses: AlertStatus[] = ['New', 'Acknowledged', 'Under Review', 'Resolved'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid alert status.' });
      return;
    }

    if (status === 'Resolved' && (typeof resolutionNotes !== 'string' || resolutionNotes.trim().length < 3)) {
      res.status(400).json({ error: 'Please include resolution notes when resolving an alert.' });
      return;
    }

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    const prevStatus = alert.status;
    alert.status = status;
    alert.updatedAt = new Date().toISOString();
    if (status === 'Acknowledged' || !alert.acknowledgedBy) {
      alert.acknowledgedBy = actor?.fullName ?? req.authUser!.email;
    }
    if (typeof resolutionNotes === 'string' && resolutionNotes.trim()) {
      alert.resolutionNotes = resolutionNotes.trim().slice(0, 600);
    }

    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      alertId: alert.id,
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      fromStatus: prevStatus,
      toStatus: status,
      note: (typeof resolutionNotes === 'string' && resolutionNotes.trim()) || `Status updated to ${status}.`,
      timestamp: alert.updatedAt,
    };
    store.db.alertReviews.push(review);

    // Recalculate patient status if no active high alerts remain
    const remainingOpen = store.db.alerts.filter(
      (a) => a.patientId === patient.id && a.status !== 'Resolved'
    );
    if (remainingOpen.length === 0) {
      patient.status = 'Stable';
    } else if (remainingOpen.some((a) => a.priority === 'High' && a.status === 'New')) {
      patient.status = 'Alert Active';
    } else {
      patient.status = 'Attention Required';
    }

    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: review.actorName,
      actorRole: req.authUser!.role,
      action: 'ALERT_STATUS_UPDATED',
      targetType: 'alert',
      targetId: alert.id,
      details: `${alert.patientCode} (${alert.category}): ${prevStatus} → ${status}.`,
    });
    store.save();

    res.json({
      alert: {
        ...alert,
        reviews: store.db.alertReviews.filter((r) => r.alertId === alert.id),
      },
      patient: enrichPatient(patient),
    });
  });

  app.post('/api/alerts/:id/feedback', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const alert = store.db.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const { feedback } = req.body ?? {};
    if (!['helpful', 'false_positive', 'needs_calibration'].includes(feedback)) {
      res.status(400).json({ error: 'Invalid feedback option.' });
      return;
    }
    alert.humanFeedback = feedback;
    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'PATTERN_FEEDBACK_RECORDED',
      targetType: 'alert',
      targetId: alert.id,
      details: `Staff recorded feedback "${feedback}" for ${alert.patientCode}.`,
    });
    store.save();
    res.json({ alert });
  });

  // ================= WEARABLES & SIMULATION =================
  app.get('/api/wearables', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const allowedPatients = store.db.patients.filter((p) => canAccessPatient(req.authUser!, p));
    const allowedIds = new Set(allowedPatients.map((p) => p.id));

    const wearables = store.db.wearables
      .filter((w) => req.authUser!.role === 'admin' || (w.patientId && allowedIds.has(w.patientId)))
      .map((w) => {
        const pat = store.db.patients.find((p) => p.id === w.patientId);
        return {
          ...w,
          patientName: pat?.fullName ?? 'Unassigned',
          patientCode: pat?.patientCode ?? '-',
        };
      });

    res.json({ wearables });
  });

  app.get('/api/wearables/:id', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const wearable = store.db.wearables.find((w) => w.id === req.params.id);
    if (!wearable) {
      res.status(404).json({ error: 'Wearable device not found.' });
      return;
    }
    const patient = store.db.patients.find((p) => p.id === wearable.patientId);
    if (patient && !canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied for this device.' });
      return;
    }
    const readings = store.db.sensorReadings
      .filter((r) => r.wearableId === wearable.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    res.json({
      wearable: {
        ...wearable,
        patientName: patient?.fullName ?? 'Unassigned',
        patientCode: patient?.patientCode ?? '-',
      },
      patient: patient ? enrichPatient(patient) : null,
      readings,
    });
  });

  app.post('/api/wearables/:id/simulate', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const wearable = store.db.wearables.find((w) => w.id === req.params.id);
    if (!wearable || !wearable.patientId) {
      res.status(404).json({ error: 'Assigned wearable device not found.' });
      return;
    }
    const patient = store.db.patients.find((p) => p.id === wearable.patientId);
    if (!patient || !canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied for this device.' });
      return;
    }

    const { scenario } = req.body ?? {};
    const now = new Date().toISOString();
    let movementIndex = 44;
    let restlessnessScore = 24;
    let inactivityMinutes = 20;
    let generatedAlert = null;

    if (scenario === 'restlessness') {
      movementIndex = 86;
      restlessnessScore = Math.max(store.db.settings.restlessnessThreshold + 18, 82);
      inactivityMinutes = 5;
      wearable.connectionStatus = 'Simulated';
      generatedAlert = store.createAlertFromThreshold({
        patient,
        wearable,
        category: 'Increased restlessness indicator',
        priority: 'High',
        movementIndex,
        restlessnessScore,
        inactivityMinutes,
        explanation: `Simulated telemetry exceeded configured restlessness threshold (${restlessnessScore} > ${store.db.settings.restlessnessThreshold}). A staff review is recommended.`,
      });
    } else if (scenario === 'inactivity') {
      movementIndex = 8;
      restlessnessScore = 12;
      inactivityMinutes = store.db.settings.inactivityThresholdMinutes + 25;
      wearable.connectionStatus = 'Simulated';
      generatedAlert = store.createAlertFromThreshold({
        patient,
        wearable,
        category: 'Extended inactivity',
        priority: 'Medium',
        movementIndex,
        restlessnessScore,
        inactivityMinutes,
        explanation: `Simulated telemetry recorded ${inactivityMinutes} minutes of minimal movement (threshold: ${store.db.settings.inactivityThresholdMinutes} min). Staff wellness check recommended.`,
      });
    } else if (scenario === 'disconnect') {
      wearable.connectionStatus = 'Disconnected';
      wearable.batteryPct = Math.max(5, wearable.batteryPct - 15);
      movementIndex = 0;
      restlessnessScore = 0;
      inactivityMinutes = 0;
      generatedAlert = store.createAlertFromThreshold({
        patient,
        wearable,
        category: 'Wearable disconnected',
        priority: 'Medium',
        movementIndex,
        restlessnessScore,
        inactivityMinutes,
        explanation: `Simulated signal loss on ${wearable.deviceCode}. Inspect band wear detection and battery level (${wearable.batteryPct}%).`,
      });
    } else {
      wearable.connectionStatus = 'Simulated';
      wearable.batteryPct = Math.max(40, wearable.batteryPct);
    }

    wearable.lastSyncAt = now;
    const reading = {
      id: `sr-${crypto.randomUUID().slice(0, 8)}`,
      wearableId: wearable.id,
      patientId: patient.id,
      timestamp: now,
      movementIndex,
      restlessnessScore,
      inactivityMinutes,
      wearContact: wearable.connectionStatus !== 'Disconnected',
      isSimulated: true,
    };
    store.db.sensorReadings.push(reading);

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'SIMULATION_STREAM_RUN',
      targetType: 'wearable',
      targetId: wearable.deviceCode,
      details: `Executed simulated telemetry scenario "${scenario || 'baseline'}" on ${wearable.deviceCode}.`,
    });
    store.save();

    res.json({ reading, wearable, alert: generatedAlert });
  });

  // ================= AI-ASSISTED PATTERN ANALYSIS =================
  app.post('/api/ai/analyze', requireAuth, requireRole('nurse', 'admin'), async (req: AuthenticatedRequest, res) => {
    const { patientId } = req.body ?? {};
    const patient = store.db.patients.find((p) => p.id === patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }
    if (!canAccessPatient(req.authUser!, patient)) {
      res.status(403).json({ error: 'Access denied for this patient.' });
      return;
    }

    try {
      const readings = store.db.sensorReadings.filter((r) => r.patientId === patient.id);
      const checkIns = store.db.dailyCheckIns.filter((c) => c.patientId === patient.id);
      const alerts = store.db.alerts.filter((a) => a.patientId === patient.id);

      const analysis = await analyzePatientPatterns({ patient, readings, checkIns, alerts });
      const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
      store.addAudit({
        actorUserId: req.authUser!.userId,
        actorName: actor?.fullName ?? req.authUser!.email,
        actorRole: req.authUser!.role,
        action: 'AI_PATTERN_SUMMARY_GENERATED',
        targetType: 'patient',
        targetId: patient.id,
        details: `Generated Gemini explainable pattern summary for ${patient.patientCode}.`,
      });
      store.save();

      res.json({ analysis });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'AI analysis failed.';
      if (msg === 'GEMINI_API_KEY_UNCONFIGURED') {
        res.status(503).json({
          error:
            'Gemini API key is not configured in Settings > Secrets. Deterministic threshold monitoring remains active.',
        });
        return;
      }
      console.error('Gemini pattern analysis error:', error);
      res.status(500).json({ error: 'Unable to generate AI pattern summary right now. Please try again.' });
    }
  });

  // ================= ANALYTICS & REPORTS =================
  app.get('/api/analytics', requireAuth, requireRole('nurse', 'admin'), (req: AuthenticatedRequest, res) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days) || 7));
    const cutoff = Date.now() - days * 24 * 3600 * 1000;

    const patients = store.db.patients.filter((p) => canAccessPatient(req.authUser!, p));
    const patientIds = new Set(patients.map((p) => p.id));

    const checkIns = store.db.dailyCheckIns.filter(
      (c) => patientIds.has(c.patientId) && new Date(c.createdAt).getTime() >= cutoff
    );
    const alerts = store.db.alerts.filter(
      (a) => patientIds.has(a.patientId) && new Date(a.triggerTimestamp).getTime() >= cutoff
    );
    const wearables = store.db.wearables.filter((w) => w.patientId && patientIds.has(w.patientId));

    // Daily check-in trend by day label
    const dayMap = new Map<string, { day: string; completed: number; alerts: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 3600 * 1000);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dayMap.set(label, { day: label, completed: 0, alerts: 0 });
    }

    for (const c of checkIns) {
      if (c.skipped) continue;
      const label = new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const entry = dayMap.get(label);
      if (entry) entry.completed += 1;
    }
    for (const a of alerts) {
      const label = new Date(a.triggerTimestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const entry = dayMap.get(label);
      if (entry) entry.alerts += 1;
    }

    const categoryCounts: Record<string, number> = {};
    for (const a of alerts) {
      categoryCounts[a.category] = (categoryCounts[a.category] || 0) + 1;
    }

    const connectivityCounts = {
      Simulated: wearables.filter((w) => w.connectionStatus === 'Simulated').length,
      Connected: wearables.filter((w) => w.connectionStatus === 'Connected').length,
      Disconnected: wearables.filter((w) => w.connectionStatus === 'Disconnected').length,
    };

    const resolvedAlerts = alerts.filter((a) => a.status === 'Resolved');
    const avgResolutionMinutes =
      resolvedAlerts.length > 0
        ? Math.round(
            resolvedAlerts.reduce(
              (acc, a) =>
                acc +
                Math.max(
                  5,
                  (new Date(a.updatedAt).getTime() - new Date(a.triggerTimestamp).getTime()) / 60000
                ),
              0
            ) / resolvedAlerts.length
          )
        : 24;

    res.json({
      datasetLabel: 'Demo Clinical Dataset',
      rangeDays: days,
      summary: {
        totalCheckIns: checkIns.filter((c) => !c.skipped).length,
        totalAlerts: alerts.length,
        resolvedAlerts: resolvedAlerts.length,
        avgResolutionMinutes,
        activeWearables: connectivityCounts.Connected + connectivityCounts.Simulated,
        totalWearables: wearables.length,
      },
      dailySeries: Array.from(dayMap.values()),
      alertsByCategory: Object.entries(categoryCounts).map(([category, count]) => ({ category, count })),
      connectivityBreakdown: Object.entries(connectivityCounts).map(([status, count]) => ({ status, count })),
    });
  });

  // ================= HOSPITAL ADMIN ENDPOINTS =================
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const nurses = store.db.users.filter((u) => u.role === 'nurse');
    const patients = store.db.patients.map(enrichPatient);
    const activeWearables = store.db.wearables.filter((w) => w.connectionStatus !== 'Disconnected').length;
    const openAlerts = store.db.alerts.filter((a) => a.status !== 'Resolved');

    res.json({
      stats: {
        totalPatients: patients.length,
        totalNurses: nurses.length,
        activeWearables,
        activeAlerts: openAlerts.filter((a) => a.status === 'New').length,
        pendingReviews: openAlerts.length,
        facilityStatus: 'Operational · Demo Mode',
      },
      patients,
      staff: store.db.users
        .filter((u) => u.role === 'nurse' || u.role === 'admin')
        .map(sanitizeUser),
      settings: store.db.settings,
      auditLogs: store.db.auditLogs.slice(0, 60),
    });
  });

  app.post('/api/admin/patients', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
    const { fullName, email, phone, dob, unit, room, assignedNurseId, password } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof unit !== 'string' ||
      !unit.trim()
    ) {
      res.status(400).json({ error: 'Full name, valid email, and clinical unit are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (store.db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }

    const userId = `usr-pat-${crypto.randomUUID().slice(0, 6)}`;
    const patientId = `pat-${crypto.randomUUID().slice(0, 6)}`;
    const wearableId = `dev-${crypto.randomUUID().slice(0, 6)}`;
    const patientNumber = 105 + store.db.patients.length;

    const newUser: StoredUser = {
      id: userId,
      email: normalizedEmail,
      passwordHash: hashPassword(typeof password === 'string' && password.length >= 8 ? password : 'NeuroPatient!2026'),
      role: 'patient',
      fullName: fullName.trim(),
      phone: typeof phone === 'string' ? phone.trim() : '(555) 000-0000',
      dob: typeof dob === 'string' ? dob.trim() : '1990-01-01',
      active: true,
      consentAccepted: true,
      createdAt: new Date().toISOString(),
    };

    const newWearable = {
      id: wearableId,
      deviceCode: `NS-B${430 + store.db.wearables.length}`,
      patientId,
      batteryPct: 98,
      connectionStatus: 'Simulated' as const,
      firmwareVersion: '2.4.1-sim',
      lastSyncAt: new Date().toISOString(),
      simulationMode: true,
      sensorAvailability: {
        accelerometer: true,
        motionCadence: true,
        inactivityTimer: true,
        wearDetection: true,
      },
    };

    const newPatient: PatientRecord = {
      id: patientId,
      userId,
      patientCode: `NS-P${patientNumber}`,
      fullName: newUser.fullName,
      email: normalizedEmail,
      phone: newUser.phone,
      dob: newUser.dob || '1990-01-01',
      unit: unit.trim(),
      room: typeof room === 'string' && room.trim() ? room.trim() : '315',
      assignedNurseId: typeof assignedNurseId === 'string' ? assignedNurseId : '',
      wearableId,
      status: 'Stable',
      lastCheckInAt: null,
      baselineRestlessness: 22,
      baselineInactivityMin: 45,
      active: true,
      consentAccepted: true,
    };

    store.db.users.push(newUser);
    store.db.wearables.push(newWearable);
    store.db.patients.push(newPatient);

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: 'admin',
      action: 'PATIENT_CREATED_BY_ADMIN',
      targetType: 'patient',
      targetId: patientId,
      details: `Registered ${newPatient.fullName} (${newPatient.patientCode}) in ${newPatient.unit}.`,
    });
    store.save();

    res.status(201).json({ patient: enrichPatient(newPatient) });
  });

  app.patch('/api/admin/patients/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
    const patient = store.db.patients.find((p) => p.id === req.params.id);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }
    const { fullName, unit, room, assignedNurseId, active, status } = req.body ?? {};
    if (typeof fullName === 'string' && fullName.trim()) patient.fullName = fullName.trim();
    if (typeof unit === 'string' && unit.trim()) patient.unit = unit.trim();
    if (typeof room === 'string' && room.trim()) patient.room = room.trim();
    if (typeof assignedNurseId === 'string') patient.assignedNurseId = assignedNurseId;
    if (typeof active === 'boolean') {
      patient.active = active;
      const u = store.db.users.find((usr) => usr.id === patient.userId);
      if (u) u.active = active;
    }
    const validStatuses: PatientStatus[] = ['Stable', 'Attention Required', 'Alert Active', 'Offline'];
    if (validStatuses.includes(status)) patient.status = status;

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: 'admin',
      action: 'PATIENT_UPDATED',
      targetType: 'patient',
      targetId: patient.id,
      details: `Updated record/assignment for ${patient.patientCode}.`,
    });
    store.save();
    res.json({ patient: enrichPatient(patient) });
  });

  app.post('/api/admin/staff', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
    const { fullName, email, phone, role, unit, title, password } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !['nurse', 'admin'].includes(role)
    ) {
      res.status(400).json({ error: 'Valid full name, email, and staff role (nurse/admin) are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (store.db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'A staff account with this email already exists.' });
      return;
    }

    const newStaff: StoredUser = {
      id: `usr-${role}-${crypto.randomUUID().slice(0, 6)}`,
      email: normalizedEmail,
      passwordHash: hashPassword(typeof password === 'string' && password.length >= 8 ? password : 'NeuroNurse!2026'),
      role,
      fullName: fullName.trim(),
      phone: typeof phone === 'string' ? phone.trim() : '(555) 204-8199',
      unit: typeof unit === 'string' ? unit.trim() : 'Ward 3B · Serenity Care',
      title: typeof title === 'string' ? title.trim() : role === 'nurse' ? 'Registered Nurse' : 'Administrator',
      active: true,
      consentAccepted: true,
      createdAt: new Date().toISOString(),
    };
    store.db.users.push(newStaff);

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: 'admin',
      action: 'STAFF_ACCOUNT_CREATED',
      targetType: 'user',
      targetId: newStaff.id,
      details: `Created ${role} account for ${newStaff.fullName}.`,
    });
    store.save();
    res.status(201).json({ staff: sanitizeUser(newStaff) });
  });

  app.patch('/api/admin/staff/:id', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
    const staff = store.db.users.find((u) => u.id === req.params.id && (u.role === 'nurse' || u.role === 'admin'));
    if (!staff) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    const { fullName, unit, title, active } = req.body ?? {};
    if (typeof fullName === 'string' && fullName.trim()) staff.fullName = fullName.trim();
    if (typeof unit === 'string' && unit.trim()) staff.unit = unit.trim();
    if (typeof title === 'string' && title.trim()) staff.title = title.trim();
    if (typeof active === 'boolean') staff.active = active;

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: 'admin',
      action: 'STAFF_ACCOUNT_UPDATED',
      targetType: 'user',
      targetId: staff.id,
      details: `Updated staff account for ${staff.fullName} (active=${staff.active}).`,
    });
    store.save();
    res.json({ staff: sanitizeUser(staff) });
  });

  app.patch('/api/admin/settings', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res) => {
    const {
      hospitalName,
      supportPhone,
      restlessnessThreshold,
      inactivityThresholdMinutes,
      missedCheckInHours,
      notifyCaregiversOnHighAlert,
      simulationDefault,
    } = req.body ?? {};

    if (typeof hospitalName === 'string' && hospitalName.trim()) {
      store.db.settings.hospitalName = hospitalName.trim().slice(0, 140);
    }
    if (typeof supportPhone === 'string' && supportPhone.trim()) {
      store.db.settings.supportPhone = supportPhone.trim().slice(0, 40);
    }
    if (typeof restlessnessThreshold === 'number' && restlessnessThreshold >= 20 && restlessnessThreshold <= 95) {
      store.db.settings.restlessnessThreshold = restlessnessThreshold;
    }
    if (
      typeof inactivityThresholdMinutes === 'number' &&
      inactivityThresholdMinutes >= 30 &&
      inactivityThresholdMinutes <= 360
    ) {
      store.db.settings.inactivityThresholdMinutes = inactivityThresholdMinutes;
    }
    if (typeof missedCheckInHours === 'number' && missedCheckInHours >= 6 && missedCheckInHours <= 72) {
      store.db.settings.missedCheckInHours = missedCheckInHours;
    }
    if (typeof notifyCaregiversOnHighAlert === 'boolean') {
      store.db.settings.notifyCaregiversOnHighAlert = notifyCaregiversOnHighAlert;
    }
    if (typeof simulationDefault === 'boolean') {
      store.db.settings.simulationDefault = simulationDefault;
    }

    const actor = store.db.users.find((u) => u.id === req.authUser!.userId);
    store.addAudit({
      actorUserId: req.authUser!.userId,
      actorName: actor?.fullName ?? req.authUser!.email,
      actorRole: 'admin',
      action: 'SYSTEM_SETTINGS_UPDATED',
      targetType: 'settings',
      targetId: store.db.settings.facilityCode,
      details: `Updated hospital alert thresholds and preferences.`,
    });
    store.save();
    res.json({ settings: store.db.settings });
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NeuroShield full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NeuroShield server:', err);
  process.exit(1);
});
