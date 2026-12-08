import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  Check,
  ClipboardCheck,
  Clock,
  Cpu,
  Eye,
  FileText,
  HeartHandshake,
  Lock,
  Menu,
  Radio,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  Watch,
  X,
} from 'lucide-react';
import type { UserRole } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { apiRequest } from '../lib/api.ts';

interface PublicWebsiteProps {
  onNavigateAuth: (preselectedRole?: UserRole) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const ECOSYSTEM_STAGES = [
  {
    id: 1,
    step: '01',
    title: 'Wearable Device',
    subtitle: 'Continuous wrist-worn signal capture',
    description:
      'A low-profile, hypoallergenic clinical strap engineered for comfort and continuous wear in supervised hospital settings.',
    icon: Watch,
  },
  {
    id: 2,
    step: '02',
    title: 'Sensor-Based Monitoring',
    subtitle: 'Physical & movement signals',
    description:
      'Collects tri-axial movement cadence, prolonged inactivity intervals, and wear-contact telemetry—never audio or camera data.',
    icon: Radio,
  },
  {
    id: 3,
    step: '03',
    title: 'Behavioural-Pattern Analysis',
    subtitle: 'Baseline comparison engine',
    description:
      'Compares incoming movement trends against individualized clinical baselines to highlight noticeable shifts.',
    icon: Cpu,
  },
  {
    id: 4,
    step: '04',
    title: 'Intelligent Alert Generation',
    subtitle: 'Threshold-based safety prompts',
    description:
      'Creates structured, explainable alerts when restlessness, inactivity, or disconnection crosses configured facility thresholds.',
    icon: BellRing,
  },
  {
    id: 5,
    step: '05',
    title: 'Nurse & Caregiver Notifications',
    subtitle: 'Role-scoped routing',
    description:
      'Routes actionable context to the assigned nursing station while sending only authorized summary updates to designated caregivers.',
    icon: Users,
  },
  {
    id: 6,
    step: '06',
    title: 'Human-Supervised Response',
    subtitle: 'Clinician judgment first',
    description:
      'Healthcare professionals assess the resident directly, acknowledge alerts, and record verified clinical observations.',
    icon: UserCheck,
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Wear',
    description: 'The patient wears the lightweight NeuroShield safety-support band during supervised care.',
  },
  {
    step: '02',
    title: 'Monitor',
    description: 'The wearable collects selected physical movement, cadence, and wear-contact signals.',
  },
  {
    step: '03',
    title: 'Analyse',
    description: 'The system compares movement patterns against individualized, clinician-configured thresholds.',
  },
  {
    step: '04',
    title: 'Alert',
    description: 'Potentially concerning deviations generate explainable notifications for authorized staff.',
  },
  {
    step: '05',
    title: 'Respond',
    description: 'Healthcare professionals assess the situation directly and decide on the appropriate care response.',
  },
];

const FEATURES = [
  {
    icon: Watch,
    title: 'Smart Wearable Integration',
    description: 'Structured device pairing, battery monitoring, and hardware-ready ingestion APIs.',
  },
  {
    icon: Activity,
    title: 'Movement Pattern Monitoring',
    description: 'Tracks restlessness spikes and prolonged inactivity intervals relative to resident baselines.',
  },
  {
    icon: Cpu,
    title: 'AI-Assisted Pattern Analysis',
    description: 'Generates clear, non-diagnostic summaries explaining why a pattern was flagged for human review.',
  },
  {
    icon: BellRing,
    title: 'Real-Time Caregiver Notifications',
    description: 'Delivers authorized wellness updates and high-priority safety notices to approved family contacts.',
  },
  {
    icon: ClipboardCheck,
    title: 'Patient Daily Check-ins',
    description: 'Accessible, calm 5-point daily reflection flow connecting resident voice with nursing rounds.',
  },
  {
    icon: FileText,
    title: 'Centralized Patient Records',
    description: 'Unified timeline combining self-reported check-ins, sensor trends, and clinician observations.',
  },
  {
    icon: Eye,
    title: 'Nurse Monitoring Dashboard',
    description: 'Prioritized alert centre and roster filtering built for rapid, low-friction shift handoffs.',
  },
  {
    icon: Building2,
    title: 'Hospital Administration',
    description: 'Manage facility units, staff permissions, threshold rules, and compliance audit trails.',
  },
  {
    icon: Clock,
    title: 'Activity & Health History',
    description: 'Multi-day retrospective trends with CSV export for scheduled clinical team reviews.',
  },
  {
    icon: Lock,
    title: 'Privacy-Conscious Monitoring',
    description: 'Strict role-based access, explicit patient consent records, and zero intrusive audio or video.',
  },
];

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof Building2;
}[] = [
  {
    role: 'admin',
    title: 'Hospital Administrator',
    subtitle: 'Operations & Governance',
    description:
      'Manage hospital units, staff accounts, patient assignments, threshold policies, analytics, and audit trails.',
    icon: Building2,
  },
  {
    role: 'nurse',
    title: 'Nurse / Healthcare Professional',
    subtitle: 'Clinical Safety Oversight',
    description:
      'Monitor assigned patients, triage alerts with explainable context, review check-ins, and record clinical notes.',
    icon: UserCheck,
  },
  {
    role: 'patient',
    title: 'Patient',
    subtitle: 'Guided Daily Wellness',
    description:
      'Complete daily check-ins, view personal health updates, monitor band status, and manage sharing visibility.',
    icon: HeartHandshake,
  },
  {
    role: 'caregiver',
    title: 'Caregiver',
    subtitle: 'Authorized Family Portal',
    description:
      'Receive consent-approved status summaries, check-in notifications, and designated nursing contact details.',
    icon: Users,
  },
];

export function PublicWebsite({ onNavigateAuth, onNotify }: PublicWebsiteProps) {
  const [activeStage, setActiveStage] = useState(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const [demoForm, setDemoForm] = useState({
    name: '',
    organization: '',
    email: '',
    roleTitle: '',
    message: '',
  });
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDemoSubmitting(true);
    try {
      await apiRequest('/api/demo-requests', {
        method: 'POST',
        body: JSON.stringify(demoForm),
      });
      setDemoSubmitted(true);
      onNotify('success', 'Your demonstration request has been recorded.');
      setDemoForm({ name: '', organization: '', email: '', roleTitle: '', message: '' });
    } catch (err: unknown) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setDemoSubmitting(false);
    }
  };

  const selectedStage = ECOSYSTEM_STAGES.find((s) => s.id === activeStage) || ECOSYSTEM_STAGES[0];

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0B1526]">
      {/* Sticky Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 bg-[#08111E]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-400 rounded">
            <BrandLogo variant="dark" size="md" />
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300" aria-label="Main navigation">
            <a href="#home" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#technology" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Technology
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#contact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth()}
              className="px-4 py-2 text-sm font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 rounded-lg hover:bg-white/5"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoSubmitted(false);
                setDemoModalOpen(true);
              }}
              className="px-4 py-2 text-sm font-semibold text-[#08111E] bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Request a Demo
            </button>
          </div>

          <button
            type="button"
            className="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#08111E] px-4 py-4 space-y-2">
            {['Home', 'Technology', 'How It Works', 'Features', 'About', 'Contact'].map((label) => {
              const id = label.toLowerCase().replace(/\s+/g, '-');
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  {label}
                </a>
              );
            })}
            <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth();
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-white/20 text-sm font-medium text-white"
              >
                Sign In to Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDemoSubmitted(false);
                  setDemoModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-400 text-[#08111E] text-sm font-semibold"
              >
                Request a Demo
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden bg-[#08111E] text-white border-b border-slate-800/80"
      >
        {/* Subtle radial emerald aura & technical grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 72% 38%, rgba(16, 185, 129, 0.14), transparent 52%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 48px 48px, 48px 48px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <p className="text-xs font-medium tracking-wide text-emerald-300">
              Supervised Mental Healthcare · Safety-Support Ecosystem
            </p>
            <h1 className="font-display font-bold text-[clamp(2.25rem,4vw,3.6rem)] leading-[1.08] tracking-tight text-white [text-wrap:balance]">
              Intelligent Patient Safety. A More Connected Approach to Care.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              NeuroShield brings wearable technology, intelligent monitoring and real-time caregiver
              notifications together to support safer, more responsive mental healthcare environments.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigateAuth()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#08111E] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore NeuroShield</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 hover:text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0"
              >
                Discover How It Works
              </a>
            </div>

            <div className="pt-6 border-t border-white/10 grid grid-cols-3 gap-6 text-xs text-slate-400">
              <div>
                <p className="text-white font-semibold text-sm">Human-Supervised</p>
                <p className="mt-1">Clinicians review every alert</p>
              </div>
              <div>
                <p className="text-white font-semibold text-sm">4 Role Portals</p>
                <p className="mt-1">Admin, Nurse, Patient, Caregiver</p>
              </div>
              <div>
                <p className="text-white font-semibold text-sm">Privacy-First</p>
                <p className="mt-1">Consent-scoped visibility</p>
              </div>
            </div>
          </motion.div>

          {/* Hero 3D Wearable Band Showcase */}
          <div className="lg:col-span-6 relative">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#0C1829] shadow-2xl"
            >
              <img
                src="/src/assets/images/hero_neuroshield_band_1796758147853.jpg"
                alt="NeuroShield clinical wearable wrist band with optical and movement sensor module"
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] object-cover"
              />
              {/* Subtle technical overlay lines */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
                viewBox="0 0 600 450"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M110 140 L215 185"
                  stroke="#34D399"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx="215" cy="185" r="3" fill="#34D399" />
                <path
                  d="M475 295 L360 245"
                  stroke="#2DD4BF"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx="360" cy="245" r="3" fill="#2DD4BF" />
              </svg>

              {/* Restrained technical callouts */}
              <div className="absolute top-4 left-4 bg-[#08111E]/85 backdrop-blur-md border border-white/15 rounded-lg px-3 py-2 text-xs">
                <p className="text-emerald-300 font-medium">Tri-Axial Movement Cadence</p>
                <p className="font-mono tabular-nums text-slate-300 mt-0.5">Baseline Sync · Active</p>
              </div>

              <div className="absolute bottom-4 right-4 bg-[#08111E]/85 backdrop-blur-md border border-white/15 rounded-lg px-3 py-2 text-xs text-right">
                <p className="text-teal-300 font-medium">Wear-Contact & Restlessness</p>
                <p className="font-mono tabular-nums text-slate-300 mt-0.5">Illustrative Hardware Concept</p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Problem Statement Section */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 tracking-wide">
                  Clinical Care Challenges
                </p>
                <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-[#0A1628] tracking-tight [text-wrap:balance]">
                  Continuous Care Shouldn&apos;t Depend on Constant Manual Observation.
                </h2>
                <p className="mt-4 text-slate-600 leading-relaxed">
                  In inpatient psychiatric units and supervised recovery programs, clinical teams
                  balance round-the-clock safety responsibilities with compassionate human support.
                </p>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/clinical_care_environment_1796758149678.jpg"
                  alt="Modern mental healthcare nursing station with nurse reviewing patient safety notes"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                {
                  index: '01',
                  title: 'Multi-Patient Observation Gaps',
                  body: 'Nurses oversee multiple residents simultaneously, making continuous line-of-sight observation difficult across shifts.',
                },
                {
                  index: '02',
                  title: 'Delayed Pattern Recognition',
                  body: 'Gradual shifts in overnight restlessness or prolonged daytime withdrawal can go unnoticed between scheduled rounds.',
                },
                {
                  index: '03',
                  title: 'Heavy Staff & Caregiver Workload',
                  body: 'Manual rounding logs and reactive escalations add administrative strain to already demanding clinical schedules.',
                },
                {
                  index: '04',
                  title: 'Fragmented Patient Updates',
                  body: 'Self-reported check-ins, nurse observations, and device status often live in disconnected notebooks or tools.',
                },
                {
                  index: '05',
                  title: 'Coordinating Safety Information',
                  body: 'Sharing timely, consent-appropriate updates across shift teams and authorized family caregivers lacks a unified workflow.',
                  span: true,
                },
              ].map((item) => (
                <div
                  key={item.index}
                  className={`p-6 rounded-xl border border-slate-200 bg-[#F9FBFD] hover:border-emerald-600/40 transition-colors ${
                    item.span ? 'sm:col-span-2' : ''
                  }`}
                >
                  <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                    {item.index}
                  </span>
                  <h3 className="mt-2 font-display font-semibold text-lg text-[#0A1628]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Solution Ecosystem Section */}
      <section className="py-20 bg-[#F6F8FB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Connected Safety-Support Ecosystem
            </p>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-[#0A1628] tracking-tight [text-wrap:balance]">
              Introducing a More Connected Safety-Support Ecosystem.
            </h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Select any stage below to inspect how wearable signals move from non-intrusive
              monitoring to human-supervised clinical response.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ECOSYSTEM_STAGES.map((stage) => {
                const Icon = stage.icon;
                const isSelected = stage.id === activeStage;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStage(stage.id)}
                    className={`text-left p-5 rounded-xl border transition-all ${
                      isSelected
                        ? 'bg-[#0A1628] text-white border-[#0A1628] shadow-md'
                        : 'bg-white text-[#0A1628] border-slate-200 hover:border-emerald-600/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        Stage {stage.step}
                      </span>
                      <Icon
                        className={`w-4 h-4 ${isSelected ? 'text-emerald-300' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-2.5 font-display font-semibold text-base">{stage.title}</h3>
                    <p
                      className={`mt-1 text-xs ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {stage.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-7 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <selectedStage.icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-xs text-emerald-700 font-semibold">
                    Stage {selectedStage.step} of 06
                  </p>
                  <h3 className="font-display font-bold text-xl text-[#0A1628]">
                    {selectedStage.title}
                  </h3>
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{selectedStage.description}</p>
              <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
                <span>Information Flow</span>
                <span className="font-mono text-[#0A1628]">
                  Band → Threshold Engine → Staff Review
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works: 5-Step Journey */}
      <section id="how-it-works" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Five-Step Care Workflow
            </p>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-[#0A1628] tracking-tight">
              How NeuroShield Supports Daily Care
            </h2>
          </div>

          <div className="mt-12 relative">
            {/* Desktop connecting line */}
            <div className="hidden lg:block absolute top-6 left-0 right-0 h-px bg-slate-200" />
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {HOW_IT_WORKS.map((item) => (
                <div key={item.step} className="relative pl-10 lg:pl-0">
                  {/* Mobile vertical line */}
                  <div className="lg:hidden absolute left-4 top-8 bottom-0 w-px bg-slate-200" />
                  <div className="absolute left-0 top-0 lg:relative lg:mb-5 w-9 h-9 lg:w-12 lg:h-12 rounded-full bg-[#0A1628] text-emerald-300 font-mono text-xs lg:text-sm font-semibold flex items-center justify-center border-4 border-white shadow-sm tabular-nums">
                    {item.step}
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#0A1628]">
                    {item.step} — {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 bg-[#F6F8FB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-[#0A1628] tracking-tight">
              Built for Clinical Clarity and Calm Oversight
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white rounded-xl border border-slate-200 p-5 hover:-translate-y-0.5 hover:border-emerald-600/50 transition-all"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0A1628] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display font-semibold text-sm text-[#0A1628]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{feat.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Technology Architecture Section */}
      <section id="technology" className="py-20 bg-[#08111E] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-semibold text-emerald-300 tracking-wide">
                System Architecture
              </p>
              <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight [text-wrap:balance]">
                Transparent Pipeline from Wearable Signal to Human Oversight
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Every stage in the NeuroShield pipeline is designed for auditability, explainable
                threshold checks, and strict role-based isolation.
              </p>

              {/* Pipeline pills as interactive architectural flow */}
              <div className="pt-2 flex flex-wrap items-center gap-2 text-xs font-mono">
                {[
                  'Wearable Sensors',
                  'Data Processing',
                  'Pattern Analysis',
                  'Alert Engine',
                  'Healthcare Dashboard',
                  'Human Response',
                ].map((node, i, arr) => (
                  <React.Fragment key={node}>
                    <span className="px-3 py-1.5 rounded-md bg-white/5 border border-white/15 text-slate-200">
                      {node}
                    </span>
                    {i < arr.length - 1 && (
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-white/15 bg-white">
                <img
                  src="/src/assets/images/wearable_sensor_architecture_1796758147611.jpg"
                  alt="Isometric clinical view of NeuroShield wearable strap and recessed sensor module"
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>

          {/* Transparent Distinction: Demonstrated vs Simulated Hardware */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-6">
              <p className="text-xs font-semibold text-emerald-300">
                Demonstrated Platform Functionality
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-200">
                {[
                  'Role-based authentication & server-enforced access control (4 user roles)',
                  'Interactive patient daily check-in logging and history tracking',
                  'Nurse alert triage, acknowledgement, resolution workflow, and observation notes',
                  'Hospital admin staff/patient management, threshold controls, and audit logging',
                  'AI-assisted explainable pattern summaries via server-side Gemini integration',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-semibold text-teal-300">
                Simulated / Proposed Hardware Capabilities
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                {[
                  'Physical BLE / Wi-Fi wrist strap telemetry is explicitly labeled in Simulation Mode',
                  'Sensor streams (movement index, restlessness, inactivity) use structured demo baselines',
                  'Architecture exposes documented REST ingestion endpoints for future certified hardware',
                  'Clinical validation and hospital regulatory approvals remain out of scope for demo mode',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Sliders className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* User Roles Section */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Role-Based Experiences
            </p>
            <h2 className="mt-2 font-display font-bold text-3xl sm:text-4xl text-[#0A1628] tracking-tight">
              Dedicated Workspaces for Every Care Participant
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.role}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F9FBFD] p-6"
                >
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-[#0A1628] text-emerald-300 flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="mt-4 text-xs font-medium text-emerald-700">{card.subtitle}</p>
                    <h3 className="mt-1 font-display font-bold text-lg text-[#0A1628]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth(card.role)}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A1628] hover:text-emerald-700 transition-colors"
                  >
                    <span>Open {card.title.split(' ')[0]} Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Privacy & Trust + About Section */}
      <section id="about" className="py-20 bg-[#F6F8FB] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-emerald-700 tracking-wide">
                Privacy, Consent & Responsible Design
              </p>
              <h2 className="font-display font-bold text-3xl text-[#0A1628] tracking-tight">
                Engineered Around Patient Dignity and Human Oversight
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                NeuroShield is designed as a safety-support platform—not an automated diagnostic
                system or a replacement for trained healthcare professionals and emergency services.
              </p>
              <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                <strong className="text-[#0A1628] block mb-1">Clinical Responsibility Notice</strong>
                NeuroShield is a proposed safety-support software prototype. Alerts highlight
                movement or check-in pattern variations for staff review and never constitute
                medical or psychiatric diagnoses.
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Role-Based Access Control',
                  body: 'Server-side permission checks ensure nurses see assigned patients and admins govern operations.',
                },
                {
                  title: 'Authorized Data Visibility',
                  body: 'Caregivers view only explicitly permitted status summaries and designated clinical contacts.',
                },
                {
                  title: 'Secure Authentication',
                  body: 'Salted password hashing, signed session tokens, and password recovery verification.',
                },
                {
                  title: 'Explicit Patient Consent',
                  body: 'Consent acknowledgement is captured during registration and surfaced transparently in portals.',
                },
                {
                  title: 'Comprehensive Activity Auditing',
                  body: 'Sign-ins, alert reviews, clinical observations, and threshold changes write immutable audit logs.',
                },
                {
                  title: 'Privacy-Conscious Monitoring',
                  body: 'Tracks non-invasive movement cadence and check-ins—never cameras, microphones, or location tracking.',
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="p-5 rounded-xl bg-white border border-slate-200"
                >
                  <div className="flex items-center gap-2 text-[#0A1628] font-display font-semibold text-sm">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>{pillar.title}</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{pillar.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA / Contact Section */}
      <section id="contact" className="py-20 bg-[#0A1628] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight [text-wrap:balance]">
            Building a Safer, More Connected Healthcare Experience.
          </h2>
          <p className="text-slate-300 max-w-2xl mx-auto text-sm sm:text-base">
            Explore the live multi-role clinical platform with sample demo credentials or request a
            guided walkthrough for your care facility.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setDemoSubmitted(false);
                setDemoModalOpen(true);
              }}
              className="px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#08111E] font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Request a Demo
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth()}
              className="px-6 py-3 rounded-lg border border-white/25 hover:border-white/50 text-white font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Access Platform
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#08111E] text-slate-400 border-t border-white/10 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <BrandLogo variant="dark" size="sm" />
            <p className="mt-2 text-xs text-slate-400">
              Smarter Monitoring. Safer Care. Human-Centred Healthcare.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#about" className="hover:text-white transition-colors">
              About NeuroShield
            </a>
            <a href="#technology" className="hover:text-white transition-colors">
              Technology
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#contact" className="hover:text-white transition-colors">
              Contact
            </a>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-white transition-colors"
            >
              Terms and Conditions
            </button>
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} NeuroShield Health Systems. Demo Prototype.
          </p>
        </div>
      </footer>

      {/* Request Demo Modal */}
      {demoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="demo-modal-title" className="font-display font-bold text-xl text-[#0A1628]">
                Request a Clinical Demonstration
              </h3>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {demoSubmitted ? (
              <div className="mt-6 py-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="font-display font-bold text-lg text-[#0A1628]">Request Received</h4>
                <p className="text-sm text-slate-600">
                  Thank you. Your demonstration inquiry has been stored in the NeuroShield portal.
                  You can also sign into any role right now using the Demo Portal.
                </p>
                <div className="pt-3 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDemoModalOpen(false);
                      onNavigateAuth();
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-sm font-semibold"
                  >
                    Open Live Demo Portal
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleDemoSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="demo-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="demo-name"
                    type="text"
                    required
                    value={demoForm.name}
                    onChange={(e) => setDemoForm({ ...demoForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    placeholder="Dr. Sarah Alverez"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="demo-org" className="block text-xs font-medium text-slate-700 mb-1">
                      Hospital / Facility
                    </label>
                    <input
                      id="demo-org"
                      type="text"
                      required
                      value={demoForm.organization}
                      onChange={(e) => setDemoForm({ ...demoForm, organization: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="Mercy Behavioral Health"
                    />
                  </div>
                  <div>
                    <label htmlFor="demo-role" className="block text-xs font-medium text-slate-700 mb-1">
                      Role / Title
                    </label>
                    <input
                      id="demo-role"
                      type="text"
                      value={demoForm.roleTitle}
                      onChange={(e) => setDemoForm({ ...demoForm, roleTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                      placeholder="Director of Nursing"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="demo-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Work Email
                  </label>
                  <input
                    id="demo-email"
                    type="email"
                    required
                    value={demoForm.email}
                    onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    placeholder="s.alverez@hospital.org"
                  />
                </div>
                <div>
                  <label htmlFor="demo-msg" className="block text-xs font-medium text-slate-700 mb-1">
                    Care Environment Notes (Optional)
                  </label>
                  <textarea
                    id="demo-msg"
                    rows={3}
                    value={demoForm.message}
                    onChange={(e) => setDemoForm({ ...demoForm, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-emerald-600"
                    placeholder="Number of supervised beds, workflow goals, or integration questions..."
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDemoModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={demoSubmitting}
                    className="px-5 py-2 rounded-lg bg-[#0A1628] hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-60"
                  >
                    {demoSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Privacy & Terms Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#0A1628]">
                {legalModal === 'privacy' ? 'Privacy & Data Governance Policy' : 'Terms & Clinical Safety Notice'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700"
                aria-label="Close legal notice"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-slate-600 space-y-3 leading-relaxed">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    NeuroShield applies role-based access control so patients, caregivers, nurses,
                    and administrators only access explicitly authorized records.
                  </p>
                  <p>
                    All records displayed in this environment represent a clearly labeled Demo Mode
                    dataset. No real patient health information should be entered into evaluation
                    instances.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    NeuroShield is an AI-assisted wearable safety-support prototype designed to
                    assist—never replace—trained clinical judgment, direct observation, or emergency
                    response protocols.
                  </p>
                  <p>
                    Generated pattern summaries and threshold alerts are informational prompts for
                    human review and do not represent medical diagnoses.
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
