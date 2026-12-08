import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { UserProfile, UserRole } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { apiRequest, setAuthToken } from '../lib/api.ts';

interface AuthPortalProps {
  initialRole?: UserRole | null;
  onBackToSite: () => void;
  onAuthenticated: (user: UserProfile) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type AuthView = 'role-select' | 'login' | 'register-patient' | 'forgot-password';

const ROLE_CONFIG: Record<
  UserRole,
  {
    label: string;
    subtitle: string;
    description: string;
    icon: typeof Building2;
    demoEmail: string;
    demoPass: string;
    demoName: string;
  }
> = {
  admin: {
    label: 'Hospital Management',
    subtitle: 'Administrator & Operations Portal',
    description: 'Manage facility wards, staff permissions, patient rosters, thresholds, and audit logs.',
    icon: Building2,
    demoEmail: 'marcus.chen@neuroshield.demo',
    demoPass: 'NeuroAdmin!2026',
    demoName: 'Dr. Marcus Chen',
  },
  nurse: {
    label: 'Healthcare Professional',
    subtitle: 'Nursing & Clinical Monitoring Portal',
    description: 'Monitor assigned patients, triage pattern alerts, review check-ins, and log care notes.',
    icon: UserCheck,
    demoEmail: 'elena.rostova@neuroshield.demo',
    demoPass: 'NeuroNurse!2026',
    demoName: 'Elena Rostova, RN',
  },
  patient: {
    label: 'Patient',
    subtitle: 'Personal Safety & Check-in Portal',
    description: 'Submit daily wellness check-ins, review personal history, and check wearable connection.',
    icon: HeartHandshake,
    demoEmail: 'sarah.jenkins@neuroshield.demo',
    demoPass: 'NeuroPatient!2026',
    demoName: 'Sarah Jenkins',
  },
  caregiver: {
    label: 'Caregiver',
    subtitle: 'Authorized Family & Support Portal',
    description: 'View consent-approved patient status summaries, check-in updates, and staff contacts.',
    icon: Users,
    demoEmail: 'david.jenkins@neuroshield.demo',
    demoPass: 'NeuroCare!2026',
    demoName: 'David Jenkins',
  },
};

export function AuthPortal({
  initialRole = null,
  onBackToSite,
  onAuthenticated,
  onNotify,
}: AuthPortalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(initialRole);
  const [view, setView] = useState<AuthView>(initialRole ? 'login' : 'role-select');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Patient registration state
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    dob: '',
    password: '',
    confirmPassword: '',
    consentAccepted: false,
  });
  const [showRegPass, setShowRegPass] = useState(false);

  // Password recovery state
  const [resetEmail, setResetEmail] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'verify' | 'done'>('request');
  const [resetCode, setResetCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setView('login');
    setErrorMsg(null);
    setEmail('');
    setPassword('');
  };

  const handleFillDemo = () => {
    if (!selectedRole) return;
    const cfg = ROLE_CONFIG[selectedRole];
    setEmail(cfg.demoEmail);
    setPassword(cfg.demoPass);
    setErrorMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setErrorMsg(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const result = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          role: selectedRole,
          rememberMe,
        }),
      });
      setAuthToken(result.token);
      onNotify('success', `Signed in as ${result.user.fullName}.`);
      onAuthenticated(result.user);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePatientRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (regForm.fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regForm.email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (regForm.phone.trim().length < 7) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (!regForm.dob) {
      setErrorMsg('Please enter your date of birth.');
      return;
    }
    if (regForm.password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (regForm.password !== regForm.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!regForm.consentAccepted) {
      setErrorMsg('Please acknowledge the consent statement to continue.');
      return;
    }

    setLoading(true);
    try {
      const result = await apiRequest<{ token: string; user: UserProfile }>(
        '/api/auth/register-patient',
        {
          method: 'POST',
          body: JSON.stringify({
            fullName: regForm.fullName.trim(),
            email: regForm.email.trim(),
            phone: regForm.phone.trim(),
            dob: regForm.dob,
            password: regForm.password,
            consentAccepted: regForm.consentAccepted,
          }),
        }
      );
      setAuthToken(result.token);
      onNotify('success', 'Patient account created and consent recorded.');
      onAuthenticated(result.user);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<{
        ok: boolean;
        message: string;
        demoVerificationCode?: string;
      }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      setPreviewCode(data.demoVerificationCode ?? null);
      setResetStage('verify');
      onNotify('success', data.message);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (resetCode.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: resetEmail.trim(),
          token: resetCode.trim(),
          newPassword,
        }),
      });
      setResetStage('done');
      onNotify('success', 'Password updated. You can now sign in.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const currentRoleCfg = selectedRole ? ROLE_CONFIG[selectedRole] : null;

  return (
    <div className="min-h-screen bg-[#08111E] text-white flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-white/10 px-4 sm:px-8 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to NeuroShield</span>
        </button>
        <BrandLogo variant="dark" size="sm" />
        <span className="text-xs text-slate-400 hidden sm:inline">Demo Mode Environment</span>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl">
          {/* Role Selection Entry */}
          {view === 'role-select' && (
            <div className="space-y-8">
              <div className="text-center max-w-xl mx-auto space-y-3">
                <p className="text-xs font-semibold text-emerald-300 tracking-wide">
                  Role-Based Access Portal
                </p>
                <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
                  Welcome to NeuroShield
                </h1>
                <p className="text-sm text-slate-300">
                  Select your authorized access category to continue to your dedicated workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(Object.keys(ROLE_CONFIG) as UserRole[]).map((roleKey) => {
                  const cfg = ROLE_CONFIG[roleKey];
                  const Icon = cfg.icon;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => handleSelectRole(roleKey)}
                      className="text-left p-6 rounded-2xl bg-[#0D1B2E] border border-white/10 hover:border-emerald-400/60 hover:bg-[#112238] transition-all group"
                    >
                      <div className="flex items-start justify-between">
                        <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 flex items-center justify-center">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span className="text-xs font-medium text-slate-400 group-hover:text-emerald-300 transition-colors">
                          Select Category →
                        </span>
                      </div>
                      <h2 className="mt-4 font-display font-bold text-lg text-white">
                        {cfg.label}
                      </h2>
                      <p className="text-xs text-emerald-300 mt-0.5">{cfg.subtitle}</p>
                      <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                        {cfg.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="text-center text-xs text-slate-400">
                NeuroShield enforces server-side role permissions and activity auditing across all
                workspaces.
              </p>
            </div>
          )}

          {/* Dedicated Role Login Screen */}
          {view === 'login' && currentRoleCfg && selectedRole && (
            <div className="max-w-md mx-auto bg-white text-[#0B1526] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setView('role-select');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0A1628]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to role selection</span>
                </button>
                <span className="text-xs font-medium text-emerald-700">{currentRoleCfg.label}</span>
              </div>

              <div>
                <div className="w-11 h-11 rounded-xl bg-[#0A1628] text-emerald-300 flex items-center justify-center mb-4">
                  <currentRoleCfg.icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h1 className="font-display font-bold text-2xl text-[#0A1628]">
                  {currentRoleCfg.label} Sign In
                </h1>
                <p className="text-xs text-slate-600 mt-1">{currentRoleCfg.subtitle}</p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    placeholder={currentRoleCfg.demoEmail}
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-11 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetStage('request');
                      setPreviewCode(null);
                      setErrorMsg(null);
                      setView('forgot-password');
                    }}
                    className="font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white font-semibold text-sm transition-colors disabled:opacity-60 min-h-[44px]"
                >
                  {loading ? 'Verifying credentials...' : 'Sign In'}
                </button>
              </form>

              {/* Demo Mode Quick-Fill */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Demo Account ({currentRoleCfg.demoName})</span>
                  <button
                    type="button"
                    onClick={handleFillDemo}
                    className="font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Fill Demo Credentials
                  </button>
                </div>
                <p className="font-mono text-[11px] text-slate-500 truncate">
                  {currentRoleCfg.demoEmail} · {currentRoleCfg.demoPass}
                </p>
              </div>

              {selectedRole === 'patient' && (
                <div className="pt-3 border-t border-slate-200 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setView('register-patient');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1628] hover:text-emerald-700"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>New patient? Register with consent acknowledgement</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Patient Registration Flow */}
          {view === 'register-patient' && (
            <div className="max-w-lg mx-auto bg-white text-[#0B1526] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('patient');
                    setView('login');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0A1628]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Patient Sign In</span>
                </button>
                <span className="text-xs font-medium text-emerald-700">Patient Registration</span>
              </div>

              <div>
                <h1 className="font-display font-bold text-2xl text-[#0A1628]">
                  Create Patient Account
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  Register for personal daily check-ins and supervised wearable status visibility.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handlePatientRegister} className="space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regForm.fullName}
                    onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    placeholder="Jordan Taylor"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="jordan@example.com"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="(555) 310-4421"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-dob" className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of birth
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    required
                    value={regForm.dob}
                    onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                      Password (8+ characters)
                    </label>
                    <div className="relative">
                      <input
                        id="reg-pass"
                        type={showRegPass ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={regForm.password}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400"
                        aria-label="Toggle password visibility"
                      >
                        {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm password
                    </label>
                    <input
                      id="reg-confirm"
                      type={showRegPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={regForm.confirmPassword}
                      onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700 leading-relaxed">
                  <input
                    type="checkbox"
                    checked={regForm.consentAccepted}
                    onChange={(e) =>
                      setRegForm({ ...regForm, consentAccepted: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    I acknowledge that NeuroShield is a safety-support platform for supervised care,
                    consent to sharing my daily check-ins with my assigned clinical team, and
                    understand it does not replace emergency services.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white font-semibold text-sm disabled:opacity-60 min-h-[44px]"
                >
                  {loading ? 'Creating Account...' : 'Complete Registration'}
                </button>
              </form>
            </div>
          )}

          {/* Password Recovery Flow */}
          {view === 'forgot-password' && (
            <div className="max-w-md mx-auto bg-white text-[#0B1526] rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
              <button
                type="button"
                onClick={() => {
                  setView('login');
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0A1628]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-display font-bold text-xl text-[#0A1628]">
                    Password Recovery
                  </h1>
                  <p className="text-xs text-slate-600">Verify account ownership with a 6-digit code</p>
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              {resetStage === 'request' && (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Email Address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="name@neuroshield.demo"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] text-white font-semibold text-sm disabled:opacity-60 min-h-[44px]"
                  >
                    {loading ? 'Issuing Verification Code...' : 'Send Verification Code'}
                  </button>
                </form>
              )}

              {resetStage === 'verify' && (
                <form onSubmit={handleCompleteReset} className="space-y-4">
                  {previewCode && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <span className="font-semibold block">Demo Mode Verification Code</span>
                      <span className="font-mono text-sm font-bold tracking-wider">{previewCode}</span>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-slate-700 mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-emerald-600"
                      placeholder="123456"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                      New Password (8+ characters)
                    </label>
                    <input
                      id="new-pass"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="confirm-new-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      id="confirm-new-pass"
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] text-white font-semibold text-sm disabled:opacity-60 min-h-[44px]"
                  >
                    {loading ? 'Updating Password...' : 'Reset Password'}
                  </button>
                </form>
              )}

              {resetStage === 'done' && (
                <div className="py-4 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h2 className="font-display font-bold text-lg text-[#0A1628]">Password Updated</h2>
                  <p className="text-xs text-slate-600">
                    Your password has been securely updated. Return to sign in with your new credentials.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('login')}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] text-white text-sm font-semibold"
                  >
                    Return to Sign In
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
