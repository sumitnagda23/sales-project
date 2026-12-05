import fs from 'fs';
import path from 'path';
import type {
  Activity,
  AutomationRule,
  CallTranscriptAnalysis,
  Contact,
  CrmState,
  Deal,
  Sequence,
  SequenceEnrollment,
} from '../src/types/crm.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'crm-store.json');

function createSeedState(): CrmState {
  const now = new Date('2026-12-05T07:00:00-08:00');
  const daysAgo = (d: number) =>
    new Date(now.getTime() - d * 24 * 60 * 60 * 1000).toISOString();
  const daysFromNow = (d: number) =>
    new Date(now.getTime() + d * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const contacts: Contact[] = [
    {
      id: 'cnt-1',
      name: 'Marcus Chen',
      title: 'VP of Operations',
      company: 'Northstar Logistics',
      email: 'm.chen@northstarlogistics.io',
      phone: '+1 (415) 890-4412',
      avatarUrl: '/src/assets/images/avatar_contact_marcus_1796482949584.jpg',
      leadScore: 91,
      fitTier: 'High Fit',
      intentSignal: 'Requested multi-hub warehouse telemetry pricing',
      lastTouchAt: daysAgo(1),
      status: 'Meeting Booked',
      aiScoringRationale: 'Executive sponsor actively evaluating enterprise rollout across 14 distribution centers.',
    },
    {
      id: 'cnt-2',
      name: 'Elena Rostova',
      title: 'Chief Procurement Officer',
      company: 'Helios BioSystems',
      email: 'erostova@heliosbio.com',
      phone: '+1 (617) 342-1190',
      avatarUrl: '/src/assets/images/avatar_contact_elena_1796482949520.jpg',
      leadScore: 86,
      fitTier: 'High Fit',
      intentSignal: 'Completed security questionnaire & MSA review',
      lastTouchAt: daysAgo(2),
      status: 'Active',
      aiScoringRationale: 'Procurement lead aligned on Q4 budget cycle; legal redlines pending.',
    },
    {
      id: 'cnt-3',
      name: 'David Okafor',
      title: 'Chief Technology Officer',
      company: 'Kestrel Cloud',
      email: 'david.okafor@kestrelcloud.dev',
      phone: '+1 (206) 714-8820',
      avatarUrl: '/src/assets/images/avatar_contact_david_1796482950138.jpg',
      leadScore: 78,
      fitTier: 'High Fit',
      intentSignal: 'Evaluated REST webhook throughput docs 4 times this week',
      lastTouchAt: daysAgo(9),
      status: 'In Sequence',
      aiScoringRationale: 'Strong technical fit; no response since sandbox provisioning 9 days ago.',
    },
    {
      id: 'cnt-4',
      name: 'Hannah Lindqvist',
      title: 'Director of Revenue Operations',
      company: 'Brampton Manufacturing',
      email: 'hlindqvist@bramptonmfg.com',
      phone: '+1 (312) 509-2241',
      leadScore: 74,
      fitTier: 'Medium Fit',
      intentSignal: 'Attended enterprise workflow automation briefing',
      lastTouchAt: daysAgo(4),
      status: 'In Sequence',
      aiScoringRationale: 'Mid-market expansion opportunity with clear pain around manual order routing.',
    },
    {
      id: 'cnt-5',
      name: 'Rafael Morales',
      title: 'Head of Supply Chain',
      company: 'Solstice Energy',
      email: 'rmorales@solstice-energy.com',
      phone: '+1 (713) 640-9015',
      leadScore: 68,
      fitTier: 'Medium Fit',
      intentSignal: 'Downloaded Q3 Fleet Cost Benchmark report',
      lastTouchAt: daysAgo(0),
      status: 'Uncontacted',
      aiScoringRationale: 'New inbound MQL matching target energy infrastructure ICP.',
    },
    {
      id: 'cnt-6',
      name: 'Priya Subramanian',
      title: 'VP of Finance',
      company: 'Vanguard Freight',
      email: 'psubramanian@vanguardfreight.com',
      phone: '+1 (646) 298-7740',
      leadScore: 94,
      fitTier: 'High Fit',
      intentSignal: 'Signed pilot evaluation criteria',
      lastTouchAt: daysAgo(1),
      status: 'Active',
    },
  ];

  const deals: Deal[] = [
    {
      id: 'deal-1',
      title: 'Enterprise Fleet Dispatch Suite',
      company: 'Northstar Logistics',
      value: 148000,
      stage: 'Negotiation',
      probability: 80,
      closeDate: daysFromNow(14),
      primaryContactId: 'cnt-1',
      ownerName: 'Claire Vance',
      daysInStage: 5,
      lastActivityAt: daysAgo(1),
      riskLevel: 'Healthy',
      nextStep: 'Finalize 36-month volume discount tier with procurement',
      meddic: {
        metrics: 'Reduce dispatch idle time by 18% ($420k annual savings)',
        economicBuyer: 'Marcus Chen (VP Operations) + CFO sign-off > $100k',
        decisionCriteria: 'SOC2 Type II, sub-200ms ERP sync, multi-hub SLA',
        decisionProcess: 'Technical sign-off complete; redlines in legal review',
        identifyPain: 'Legacy regional spreadsheets causing 11% missed SLA windows',
        champion: 'Marcus Chen',
      },
    },
    {
      id: 'deal-2',
      title: 'Cold-Chain Compliance Platform',
      company: 'Helios BioSystems',
      value: 112500,
      stage: 'Proposal',
      probability: 65,
      closeDate: daysFromNow(22),
      primaryContactId: 'cnt-2',
      ownerName: 'Claire Vance',
      daysInStage: 6,
      lastActivityAt: daysAgo(2),
      riskLevel: 'Healthy',
      nextStep: 'Deliver revised data-residency addendum to Elena Rostova',
      meddic: {
        metrics: 'Audit prep reduced from 40 hrs/month to 4 hrs/month',
        economicBuyer: 'Elena Rostova (CPO)',
        decisionCriteria: 'FDA 21 CFR Part 11 audit trail & automated deviation alerts',
        decisionProcess: 'Procurement committee review scheduled Dec 15',
        identifyPain: 'Manual excursion logging delayed clinical batch releases',
        champion: 'Elena Rostova',
      },
    },
    {
      id: 'deal-3',
      title: 'API Telemetry & Billing Core',
      company: 'Kestrel Cloud',
      value: 84000,
      stage: 'Qualification',
      probability: 40,
      closeDate: daysFromNow(35),
      primaryContactId: 'cnt-3',
      ownerName: 'Claire Vance',
      daysInStage: 11,
      lastActivityAt: daysAgo(9),
      riskLevel: 'At Risk',
      nextStep: 'Re-engage David Okafor on sandbox webhook test results',
      meddic: {
        metrics: 'Consolidate 3 metering tools into 1 billing pipeline',
        economicBuyer: 'David Okafor (CTO)',
        decisionCriteria: '99.99% ingestion uptime, usage-based invoice accuracy',
        decisionProcess: 'Pending architecture review with platform engineering',
        identifyPain: 'Custom usage scripts failing during end-of-month spikes',
        champion: 'Unconfirmed',
      },
    },
    {
      id: 'deal-4',
      title: 'Multi-Plant Order Automation',
      company: 'Brampton Manufacturing',
      value: 62000,
      stage: 'Discovery',
      probability: 25,
      closeDate: daysFromNow(48),
      primaryContactId: 'cnt-4',
      ownerName: 'Claire Vance',
      daysInStage: 4,
      lastActivityAt: daysAgo(4),
      riskLevel: 'Watch',
      nextStep: 'Run ERP schema mapping workshop with RevOps & IT',
      meddic: {
        metrics: 'Cut quote-to-order turnaround from 3 days to 4 hours',
        economicBuyer: 'Unidentified (likely COO)',
        decisionCriteria: 'NetSuite bi-directional sync without custom middleware',
        decisionProcess: 'Early discovery across 2 manufacturing plants',
        identifyPain: 'Manual PDF PO entry causing 6% order rework rate',
        champion: 'Hannah Lindqvist',
      },
    },
    {
      id: 'deal-5',
      title: 'Freight Settlement Automation',
      company: 'Vanguard Freight',
      value: 195000,
      stage: 'Closed Won',
      probability: 100,
      closeDate: daysFromNow(-3),
      primaryContactId: 'cnt-6',
      ownerName: 'Claire Vance',
      daysInStage: 2,
      lastActivityAt: daysAgo(1),
      riskLevel: 'Healthy',
      nextStep: 'Customer success handoff & kickoff scheduled',
      meddic: {
        metrics: 'Eliminate $310k/yr duplicate carrier billing discrepancies',
        economicBuyer: 'Priya Subramanian (VP Finance)',
        decisionCriteria: 'Automated 3-way invoice matching & ERP ledger export',
        decisionProcess: 'Signed 24-month enterprise agreement',
        identifyPain: 'AP team spending 120 hrs/week reconciling carrier bills',
        champion: 'Priya Subramanian',
      },
    },
  ];

  const sequences: Sequence[] = [
    {
      id: 'seq-1',
      name: 'Enterprise Executive Activation',
      targetPersona: 'VP Operations / COO / Procurement',
      active: true,
      replyRate: 34.8,
      meetingsBooked: 14,
      steps: [
        {
          id: 'st-1',
          dayOffset: 0,
          channel: 'Email',
          subjectTemplate: 'Operational throughput benchmark for {{company}}',
          instruction: 'Send concise executive benchmark note referencing their specific intent signal and 18% dispatch savings case study.',
        },
        {
          id: 'st-2',
          dayOffset: 3,
          channel: 'Executive Task',
          subjectTemplate: 'Share tailored 2-slide ROI projection',
          instruction: 'Prepare custom savings estimate based on regional facility count and send via LinkedIn/email.',
        },
        {
          id: 'st-3',
          dayOffset: 6,
          channel: 'Follow-up Call',
          subjectTemplate: '15-min architecture & timeline check-in',
          instruction: 'Call direct line; confirm economic buyer alignment and security review readiness.',
        },
      ],
    },
    {
      id: 'seq-2',
      name: 'Stalled Technical Evaluation Revival',
      targetPersona: 'CTO / VP Engineering',
      active: true,
      replyRate: 28.2,
      meetingsBooked: 9,
      steps: [
        {
          id: 'st-4',
          dayOffset: 0,
          channel: 'Email',
          subjectTemplate: 'Unblocking your {{company}} sandbox integration',
          instruction: 'Offer a 20-minute pairing session with solutions engineering and highlight webhook latency benchmarks.',
        },
        {
          id: 'st-5',
          dayOffset: 4,
          channel: 'Email',
          subjectTemplate: 'Quick architecture check on Q1 priorities',
          instruction: 'Ask directly whether implementation bandwidth shifted or if technical criteria need adjustment.',
        },
      ],
    },
  ];

  const enrollments: SequenceEnrollment[] = [
    {
      id: 'enr-1',
      sequenceId: 'seq-2',
      contactId: 'cnt-3',
      dealId: 'deal-3',
      currentStepIndex: 0,
      status: 'Active',
      enrolledAt: daysAgo(2),
      nextRunAt: daysAgo(0),
    },
    {
      id: 'enr-2',
      sequenceId: 'seq-1',
      contactId: 'cnt-4',
      dealId: 'deal-4',
      currentStepIndex: 1,
      status: 'Active',
      enrolledAt: daysAgo(4),
      nextRunAt: daysAgo(0),
    },
  ];

  const automationRules: AutomationRule[] = [
    {
      id: 'rule-1',
      name: 'Idle Deal Risk Escalation',
      triggerDescription: 'Deal has no logged touchpoint for > 7 days in active pipeline',
      actionDescription: 'Flag deal At Risk and queue a re-engagement task for account owner',
      enabled: true,
      executionsCount: 4,
      lastTriggeredAt: daysAgo(1),
    },
    {
      id: 'rule-2',
      name: 'Proposal Legal & Security Gate',
      triggerDescription: 'Deal advances to Proposal or Negotiation stage',
      actionDescription: 'Auto-create Security & MSA Checklist task due in 48 hours',
      enabled: true,
      executionsCount: 7,
      lastTriggeredAt: daysAgo(2),
    },
    {
      id: 'rule-3',
      name: 'Inbound High-Intent Auto-Sequence',
      triggerDescription: 'Contact lead score >= 75 and status is Uncontacted',
      actionDescription: 'Enroll contact into Enterprise Executive Activation sequence',
      enabled: true,
      executionsCount: 5,
      lastTriggeredAt: daysAgo(3),
    },
  ];

  const activities: Activity[] = [
    {
      id: 'act-1',
      dealId: 'deal-1',
      contactId: 'cnt-1',
      type: 'email',
      title: 'Sent 36-month enterprise pricing schedule',
      description: 'Shared volume tier breakdown for 14 distribution hubs with SLA addendum.',
      timestamp: daysAgo(1),
      actor: 'Claire Vance',
    },
    {
      id: 'act-2',
      dealId: 'deal-1',
      contactId: 'cnt-1',
      type: 'task',
      title: 'Confirm CFO signature window for Dec 18 close',
      description: 'Align with Marcus Chen prior to procurement board cut-off.',
      timestamp: daysAgo(1),
      actor: 'Claire Vance',
      completed: false,
      dueDate: daysFromNow(2),
    },
    {
      id: 'act-3',
      dealId: 'deal-2',
      contactId: 'cnt-2',
      type: 'call',
      title: 'Procurement alignment call with Elena Rostova',
      description: 'Confirmed SOC2 report accepted; legal requested EU/US data residency clause.',
      timestamp: daysAgo(2),
      actor: 'Claire Vance',
    },
    {
      id: 'act-4',
      dealId: 'deal-3',
      contactId: 'cnt-3',
      type: 'automation',
      title: 'Idle Deal Risk Escalation triggered',
      description: 'No outbound or inbound activity logged in 9 days; flagged At Risk.',
      timestamp: daysAgo(1),
      actor: 'Workflow Engine',
    },
    {
      id: 'act-5',
      dealId: 'deal-4',
      contactId: 'cnt-4',
      type: 'email',
      title: 'Sequence Step 1 delivered: Operational throughput benchmark',
      description: 'Opened twice by Hannah Lindqvist; awaiting NetSuite team attendee list.',
      timestamp: daysAgo(4),
      actor: 'Automation Sequence',
    },
  ];

  const transcripts: CallTranscriptAnalysis[] = [
    {
      id: 'tr-1',
      dealId: 'deal-1',
      title: 'Northstar Logistics — Executive Alignment & Pricing Review',
      recordedAt: daysAgo(1),
      durationMinutes: 34,
      participants: ['Claire Vance (Meridian)', 'Marcus Chen (VP Operations, Northstar)'],
      rawTranscript: `Claire: Thanks for making time today, Marcus. Following last week's technical sign-off, I wanted to walk through the 14-hub rollout pricing and make sure we're aligned ahead of your December 18th board freeze.\nMarcus: Appreciate it, Claire. The operations team signed off on the ERP sync benchmarks—sub-200ms latency held up even during peak load. Our main concern now is the CFO sign-off threshold. Anything over $100k annual requires his direct review, and he wants to see guaranteed SLA credits if dispatch idle time doesn't drop at least 15% in the first two quarters.\nClaire: That makes total sense. In our pilot baseline, Northstar averaged 18% reduction within 90 days, which equates to roughly $420k annualized savings. If we structure a 36-month term at $148k/year with a 15% Q2 performance credit clause, would legal and finance clear it by next Thursday?\nMarcus: Yes—if legal gets the redlined SLA schedule by tomorrow morning, I will champion it directly in Tuesday's executive committee.`,
      executiveSummary:
        'Technical validation is complete. CFO approval is required above $100k with a 15% idle-time reduction SLA credit clause. Marcus Chen committed to championing a $148k 36-month agreement at Tuesday’s executive committee pending redlined SLA delivery.',
      sentiment: 'Positive',
      objections: [
        'CFO review required for contracts above $100k annual commit',
        'Requested contractual SLA credit tied to 15% dispatch idle-time reduction',
      ],
      recommendedStage: 'Negotiation',
      meddicExtracted: {
        metrics: '15–18% dispatch idle time reduction ($420k annualized savings)',
        economicBuyer: 'CFO (direct sign-off > $100k) sponsored by Marcus Chen',
        decisionCriteria: 'Sub-200ms ERP sync + contractual 15% Q2 performance SLA credit',
        decisionProcess: 'Legal redline review -> Tuesday Executive Committee -> Dec 18 freeze',
        identifyPain: 'Peak load dispatch bottlenecks and SLA penalties across 14 hubs',
        champion: 'Marcus Chen (VP Operations)',
      },
      actionItems: [
        'Send redlined 36-month SLA performance credit schedule to legal by tomorrow 9am',
        'Prepare 1-page CFO ROI brief ($420k savings vs $148k annual fee)',
        'Follow up with Marcus Chen after Tuesday executive committee',
      ],
      appliedToDeal: true,
    },
  ];

  return {
    deals,
    contacts,
    activities,
    sequences,
    enrollments,
    automationRules,
    transcripts,
  };
}

let cachedState: CrmState | null = null;

export function getCrmState(): CrmState {
  if (cachedState) {
    return cachedState;
  }
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      cachedState = JSON.parse(raw) as CrmState;
      return cachedState;
    }
  } catch (err) {
    console.error('Failed to read crm-store.json, falling back to seed:', err);
  }
  const seed = createSeedState();
  saveCrmState(seed);
  return seed;
}

export function saveCrmState(nextState: CrmState): CrmState {
  cachedState = nextState;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist crm-store.json:', err);
  }
  return cachedState;
}

export function resetCrmState(): CrmState {
  const seed = createSeedState();
  return saveCrmState(seed);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
