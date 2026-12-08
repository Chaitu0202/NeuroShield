import { GoogleGenAI, Type } from '@google/genai';
import type {
  AiPatternAnalysisResult,
  AlertRecord,
  DailyCheckIn,
  PatientRecord,
  SensorReading,
} from '../src/types.ts';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function analyzePatientPatterns(params: {
  patient: PatientRecord;
  readings: SensorReading[];
  checkIns: DailyCheckIn[];
  alerts: AlertRecord[];
}): Promise<AiPatternAnalysisResult> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_UNCONFIGURED');
  }

  const recentReadings = params.readings.slice(-8).map((r) => ({
    timestamp: r.timestamp,
    movementIndex: r.movementIndex,
    restlessnessScore: r.restlessnessScore,
    inactivityMinutes: r.inactivityMinutes,
    simulated: r.isSimulated,
  }));

  const recentCheckIns = params.checkIns.slice(0, 5).map((c) => ({
    mood: c.mood,
    skipped: c.skipped,
    createdAt: c.createdAt,
  }));

  const activeAlerts = params.alerts
    .filter((a) => a.status !== 'Resolved')
    .map((a) => ({
      category: a.category,
      priority: a.priority,
      status: a.status,
      explanation: a.explanation,
    }));

  const prompt = `
You are assisting clinical nursing staff inside NeuroShield, a wearable safety-support platform for supervised mental healthcare environments.
Analyze the following structured non-diagnostic telemetry and check-in history for patient ${params.patient.patientCode} (${params.patient.unit}):

Configured Baseline:
- Baseline restlessness score: ${params.patient.baselineRestlessness}
- Baseline inactivity interval (min): ${params.patient.baselineInactivityMin}
- Current status indicator: ${params.patient.status}

Recent Sensor Readings:
${JSON.stringify(recentReadings)}

Recent Self-Reported Check-ins:
${JSON.stringify(recentCheckIns)}

Open Safety-Support Alerts:
${JSON.stringify(activeAlerts)}

STRICT CLINICAL SAFETY GUIDELINES:
1. Never diagnose psychiatric or medical conditions.
2. Never claim to read thoughts, predict intentions, or determine emotional states directly from sensors.
3. Never invent accuracy percentages or confidence scores.
4. Use calm, objective, human-centred clinical language describing observable variations relative to configured baselines, and always frame output as support for human staff review.
`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Return concise, responsible clinical safety-support summaries in structured JSON. Never diagnose or invent percentages.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-3 sentence plain-language summary comparing recent readings against configured baselines.',
          },
          observedIndicators: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 concise bullet strings describing concrete observed signal variations or check-in cadence.',
          },
          recommendedAction: {
            type: Type.STRING,
            description: 'Suggested next step for human clinical staff review.',
          },
        },
        required: ['summary', 'observedIndicators', 'recommendedAction'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    observedIndicators?: string[];
    recommendedAction?: string;
  };

  return {
    patientId: params.patient.id,
    patientName: params.patient.fullName,
    generatedAt: new Date().toISOString(),
    model: 'gemini-4-hydrogen',
    summary:
      parsed.summary ||
      'Movement and check-in indicators were reviewed against configured patient baselines.',
    observedIndicators:
      Array.isArray(parsed.observedIndicators) && parsed.observedIndicators.length > 0
        ? parsed.observedIndicators
        : ['Telemetry compared against configured baseline thresholds.'],
    recommendedAction:
      parsed.recommendedAction ||
      'Continue scheduled nursing rounds and document clinical observations.',
    disclaimer:
      'AI-assisted pattern summary for human staff review only. Does not constitute a clinical assessment or diagnosis.',
  };
}
