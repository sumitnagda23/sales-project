export type DealStage =
  | 'Discovery'
  | 'Qualification'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

export type RiskLevel = 'Healthy' | 'Watch' | 'At Risk';

export type ForecastCategory = 'Commit' | 'Best Case' | 'Pipeline' | 'Closed';

export interface AccountBrief {
  company: string;
  generatedAt: string;
  summary: string;
  sources: Array<{ title: string; uri: string }>;
}

export interface ObjectionPlaybook {
  objection: string;
  reframe: string;
  proofPoint: string;
  closingQuestion: string;
}

export interface CopilotResponse {
  answer: string;
  recommendedActions: Array<{
    label: string;
    targetType: 'deal' | 'contact' | 'sequence' | 'view';
    targetId: string;
  }>;
}

export interface MeddicProfile {
  metrics: string;
  economicBuyer: string;
  decisionCriteria: string;
  decisionProcess: string;
  identifyPain: string;
  champion: string;
}

export interface DealAnalysis {
  analyzedAt: string;
  riskLevel: RiskLevel;
  recommendedProbability: number;
  momentumSummary: string;
  riskSignals: string[];
  nextBestActions: Array<{
    title: string;
    ownerActionType: 'email' | 'task' | 'meeting';
    priority: 'High' | 'Medium';
    rationale: string;
  }>;
}

export interface Deal {
  id: string;
  title: string;
  company: string;
  value: number;
  stage: DealStage;
  probability: number;
  forecastCategory?: ForecastCategory;
  closeDate: string;
  primaryContactId: string;
  ownerName: string;
  daysInStage: number;
  lastActivityAt: string;
  riskLevel: RiskLevel;
  nextStep: string;
  meddic: MeddicProfile;
  aiAnalysis?: DealAnalysis;
  accountBrief?: AccountBrief;
}

export type LeadTier = 'High Fit' | 'Medium Fit' | 'Nurture';

export interface Contact {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  leadScore: number;
  fitTier: LeadTier;
  intentSignal: string;
  lastTouchAt: string;
  status: 'Active' | 'In Sequence' | 'Meeting Booked' | 'Uncontacted';
  aiScoringRationale?: string;
}

export type ActivityType = 'email' | 'call' | 'task' | 'note' | 'automation';

export interface Activity {
  id: string;
  dealId?: string;
  contactId?: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  completed?: boolean;
  dueDate?: string;
}

export interface SequenceStep {
  id: string;
  dayOffset: number;
  channel: 'Email' | 'Executive Task' | 'Follow-up Call';
  subjectTemplate: string;
  instruction: string;
}

export interface Sequence {
  id: string;
  name: string;
  targetPersona: string;
  active: boolean;
  steps: SequenceStep[];
  replyRate: number;
  meetingsBooked: number;
}

export interface SequenceEnrollment {
  id: string;
  sequenceId: string;
  contactId: string;
  dealId?: string;
  currentStepIndex: number;
  status: 'Active' | 'Completed' | 'Paused';
  enrolledAt: string;
  nextRunAt: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  triggerDescription: string;
  actionDescription: string;
  enabled: boolean;
  executionsCount: number;
  lastTriggeredAt?: string;
}

export interface CallTranscriptAnalysis {
  id: string;
  dealId?: string;
  title: string;
  recordedAt: string;
  durationMinutes: number;
  participants: string[];
  rawTranscript: string;
  executiveSummary: string;
  sentiment: 'Positive' | 'Neutral' | 'Cautious';
  objections: string[];
  recommendedStage: DealStage;
  meddicExtracted: MeddicProfile;
  actionItems: string[];
  appliedToDeal: boolean;
}

export interface CrmState {
  deals: Deal[];
  contacts: Contact[];
  activities: Activity[];
  sequences: Sequence[];
  enrollments: SequenceEnrollment[];
  automationRules: AutomationRule[];
  transcripts: CallTranscriptAnalysis[];
}
