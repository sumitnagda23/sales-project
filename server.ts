import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createAiRouter } from './server/aiRoutes.ts';
import { getCrmState, makeId, resetCrmState, saveCrmState } from './server/crmStore.ts';
import type {
  Activity,
  CallTranscriptAnalysis,
  Contact,
  Deal,
  DealStage,
  Sequence,
} from './src/types/crm.ts';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // --- CRM REST API ---
  app.get('/api/crm/state', (_req, res) => {
    res.json(getCrmState());
  });

  app.post('/api/crm/reset', (_req, res) => {
    res.json(resetCrmState());
  });

  // Deals
  app.post('/api/deals', (req, res) => {
    const state = getCrmState();
    const payload = req.body as Partial<Deal>;
    if (!payload.title || !payload.company) {
      res.status(400).json({ error: 'Deal title and company are required.' });
      return;
    }

    const stage: DealStage = payload.stage ?? 'Discovery';
    const stageProb: Record<DealStage, number> = {
      Discovery: 25,
      Qualification: 45,
      Proposal: 65,
      Negotiation: 80,
      'Closed Won': 100,
      'Closed Lost': 0,
    };

    const newDeal: Deal = {
      id: makeId('deal'),
      title: payload.title.trim(),
      company: payload.company.trim(),
      value: Number(payload.value) || 45000,
      stage,
      probability: payload.probability ?? stageProb[stage],
      closeDate:
        payload.closeDate ??
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      primaryContactId: payload.primaryContactId ?? state.contacts[0]?.id ?? '',
      ownerName: payload.ownerName ?? 'Claire Vance',
      daysInStage: 0,
      lastActivityAt: new Date().toISOString(),
      riskLevel: 'Healthy',
      nextStep: payload.nextStep ?? 'Schedule initial stakeholder discovery session',
      meddic: payload.meddic ?? {
        metrics: 'Pending discovery quantification',
        economicBuyer: 'To be confirmed',
        decisionCriteria: 'Pending technical review',
        decisionProcess: 'Initial evaluation',
        identifyPain: 'To be mapped on discovery call',
        champion: 'To be identified',
      },
    };

    const newActivity: Activity = {
      id: makeId('act'),
      dealId: newDeal.id,
      contactId: newDeal.primaryContactId,
      type: 'note',
      title: `Deal created: ${newDeal.title}`,
      description: `Added to ${newDeal.stage} stage at $${newDeal.value.toLocaleString()}.`,
      timestamp: new Date().toISOString(),
      actor: 'Claire Vance',
    };

    const next = saveCrmState({
      ...state,
      deals: [newDeal, ...state.deals],
      activities: [newActivity, ...state.activities],
    });
    res.status(201).json({ deal: newDeal, state: next });
  });

  app.patch('/api/deals/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const existing = state.deals.find((d) => d.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Deal not found.' });
      return;
    }

    const patch = req.body as Partial<Deal>;
    const stageChanged = patch.stage && patch.stage !== existing.stage;
    const updated: Deal = {
      ...existing,
      ...patch,
      daysInStage: stageChanged ? 0 : patch.daysInStage ?? existing.daysInStage,
      meddic: patch.meddic ? { ...existing.meddic, ...patch.meddic } : existing.meddic,
    };

    const extraActivities: Activity[] = [];
    let updatedRules = state.automationRules;

    if (stageChanged) {
      extraActivities.push({
        id: makeId('act'),
        dealId: updated.id,
        contactId: updated.primaryContactId,
        type: 'note',
        title: `Stage updated: ${existing.stage} → ${updated.stage}`,
        description: `Deal moved to ${updated.stage} (${updated.probability}% win probability).`,
        timestamp: new Date().toISOString(),
        actor: 'Claire Vance',
      });

      const legalRule = state.automationRules.find((r) => r.id === 'rule-2');
      if (
        legalRule?.enabled &&
        (updated.stage === 'Proposal' || updated.stage === 'Negotiation')
      ) {
        extraActivities.push({
          id: makeId('act'),
          dealId: updated.id,
          contactId: updated.primaryContactId,
          type: 'task',
          title: `Security & MSA Checklist — ${updated.company}`,
          description: 'Auto-created by Proposal Legal & Security Gate rule.',
          timestamp: new Date().toISOString(),
          actor: 'Workflow Engine',
          completed: false,
          dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10),
        });
        updatedRules = state.automationRules.map((r) =>
          r.id === 'rule-2'
            ? {
                ...r,
                executionsCount: r.executionsCount + 1,
                lastTriggeredAt: new Date().toISOString(),
              }
            : r
        );
      }
    }

    const next = saveCrmState({
      ...state,
      deals: state.deals.map((d) => (d.id === id ? updated : d)),
      activities: [...extraActivities, ...state.activities],
      automationRules: updatedRules,
    });
    res.json({ deal: updated, state: next });
  });

  app.delete('/api/deals/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const next = saveCrmState({
      ...state,
      deals: state.deals.filter((d) => d.id !== id),
      activities: state.activities.filter((a) => a.dealId !== id),
    });
    res.json({ state: next });
  });

  // Contacts
  app.post('/api/contacts', (req, res) => {
    const state = getCrmState();
    const payload = req.body as Partial<Contact>;
    if (!payload.name || !payload.company || !payload.email) {
      res.status(400).json({ error: 'Name, company, and email are required.' });
      return;
    }

    const newContact: Contact = {
      id: makeId('cnt'),
      name: payload.name.trim(),
      title: payload.title?.trim() || 'Director',
      company: payload.company.trim(),
      email: payload.email.trim(),
      phone: payload.phone?.trim() || '+1 (555) 014-8800',
      leadScore: payload.leadScore ?? 65,
      fitTier: payload.fitTier ?? 'Medium Fit',
      intentSignal: payload.intentSignal?.trim() || 'Added manually to Meridian CRM',
      lastTouchAt: new Date().toISOString(),
      status: payload.status ?? 'Uncontacted',
    };

    const next = saveCrmState({
      ...state,
      contacts: [newContact, ...state.contacts],
    });
    res.status(201).json({ contact: newContact, state: next });
  });

  app.patch('/api/contacts/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const existing = state.contacts.find((c) => c.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    const updated: Contact = { ...existing, ...(req.body as Partial<Contact>) };
    const next = saveCrmState({
      ...state,
      contacts: state.contacts.map((c) => (c.id === id ? updated : c)),
    });
    res.json({ contact: updated, state: next });
  });

  // Activities
  app.post('/api/activities', (req, res) => {
    const state = getCrmState();
    const payload = req.body as Partial<Activity>;
    if (!payload.title) {
      res.status(400).json({ error: 'Activity title is required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const activity: Activity = {
      id: makeId('act'),
      dealId: payload.dealId,
      contactId: payload.contactId,
      type: payload.type ?? 'note',
      title: payload.title.trim(),
      description: payload.description?.trim() ?? '',
      timestamp: nowIso,
      actor: payload.actor ?? 'Claire Vance',
      completed: payload.type === 'task' ? Boolean(payload.completed) : undefined,
      dueDate: payload.dueDate,
    };

    const updatedDeals = payload.dealId
      ? state.deals.map((d) =>
          d.id === payload.dealId
            ? { ...d, lastActivityAt: nowIso, daysInStage: d.daysInStage }
            : d
        )
      : state.deals;

    const updatedContacts = payload.contactId
      ? state.contacts.map((c) =>
          c.id === payload.contactId ? { ...c, lastTouchAt: nowIso } : c
        )
      : state.contacts;

    const next = saveCrmState({
      ...state,
      activities: [activity, ...state.activities],
      deals: updatedDeals,
      contacts: updatedContacts,
    });
    res.status(201).json({ activity, state: next });
  });

  app.patch('/api/activities/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const patch = req.body as Partial<Activity>;
    const next = saveCrmState({
      ...state,
      activities: state.activities.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    });
    res.json({ state: next });
  });

  // Sequences & Enrollments
  app.post('/api/sequences', (req, res) => {
    const state = getCrmState();
    const payload = req.body as Partial<Sequence>;
    if (!payload.name || !payload.steps?.length) {
      res.status(400).json({ error: 'Sequence name and at least one step are required.' });
      return;
    }
    const newSeq: Sequence = {
      id: makeId('seq'),
      name: payload.name.trim(),
      targetPersona: payload.targetPersona?.trim() || 'Enterprise Decision Maker',
      active: payload.active ?? true,
      steps: payload.steps,
      replyRate: 0,
      meetingsBooked: 0,
    };
    const next = saveCrmState({
      ...state,
      sequences: [newSeq, ...state.sequences],
    });
    res.status(201).json({ sequence: newSeq, state: next });
  });

  app.patch('/api/sequences/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const patch = req.body as Partial<Sequence>;
    const next = saveCrmState({
      ...state,
      sequences: state.sequences.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
    res.json({ state: next });
  });

  app.post('/api/sequences/:id/enroll', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const { contactId, dealId } = req.body as { contactId?: string; dealId?: string };

    const seq = state.sequences.find((s) => s.id === id);
    const contact = state.contacts.find((c) => c.id === contactId);
    if (!seq || !contact) {
      res.status(404).json({ error: 'Sequence or contact not found.' });
      return;
    }

    const alreadyActive = state.enrollments.find(
      (e) => e.sequenceId === id && e.contactId === contactId && e.status === 'Active'
    );
    if (alreadyActive) {
      res.status(400).json({ error: `${contact.name} is already active in this sequence.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const enrollment = {
      id: makeId('enr'),
      sequenceId: id,
      contactId: contact.id,
      dealId,
      currentStepIndex: 0,
      status: 'Active' as const,
      enrolledAt: nowIso,
      nextRunAt: nowIso,
    };

    const activity: Activity = {
      id: makeId('act'),
      contactId: contact.id,
      dealId,
      type: 'automation',
      title: `Enrolled in "${seq.name}"`,
      description: `Step 1 scheduled: ${seq.steps[0]?.subjectTemplate ?? 'Outreach step'}`,
      timestamp: nowIso,
      actor: 'Workflow Engine',
    };

    const next = saveCrmState({
      ...state,
      enrollments: [enrollment, ...state.enrollments],
      contacts: state.contacts.map((c) =>
        c.id === contact.id ? { ...c, status: 'In Sequence' } : c
      ),
      activities: [activity, ...state.activities],
    });
    res.status(201).json({ enrollment, state: next });
  });

  app.post('/api/sequences/run-due', (_req, res) => {
    const state = getCrmState();
    const nowIso = new Date().toISOString();
    const executedLogs: string[] = [];
    const newActivities: Activity[] = [];

    const updatedEnrollments = state.enrollments.map((enr) => {
      if (enr.status !== 'Active') return enr;
      const seq = state.sequences.find((s) => s.id === enr.sequenceId);
      const contact = state.contacts.find((c) => c.id === enr.contactId);
      if (!seq || !seq.active || !contact) return enr;

      const step = seq.steps[enr.currentStepIndex];
      if (!step) {
        return { ...enr, status: 'Completed' as const };
      }

      const renderedSubject = step.subjectTemplate.replace(
        /\{\{company\}\}/g,
        contact.company
      );

      newActivities.push({
        id: makeId('act'),
        contactId: contact.id,
        dealId: enr.dealId,
        type: step.channel === 'Email' ? 'email' : 'task',
        title: `Executed Step ${enr.currentStepIndex + 1} (${seq.name}): ${renderedSubject}`,
        description: `${step.channel} sent/queued for ${contact.name} (${contact.company}). ${step.instruction}`,
        timestamp: nowIso,
        actor: 'Automation Sequence',
        completed: step.channel === 'Email' ? undefined : false,
      });

      executedLogs.push(`${contact.name} → Step ${enr.currentStepIndex + 1}: ${renderedSubject}`);

      const nextIndex = enr.currentStepIndex + 1;
      const isDone = nextIndex >= seq.steps.length;
      const nextStepOffset = seq.steps[nextIndex]?.dayOffset ?? 3;
      const nextRunAt = new Date(
        Date.now() + Math.max(1, nextStepOffset - step.dayOffset) * 24 * 60 * 60 * 1000
      ).toISOString();

      return {
        ...enr,
        currentStepIndex: nextIndex,
        status: isDone ? ('Completed' as const) : ('Active' as const),
        nextRunAt,
      };
    });

    const next = saveCrmState({
      ...state,
      enrollments: updatedEnrollments,
      activities: [...newActivities, ...state.activities],
    });
    res.json({ executedCount: executedLogs.length, executedLogs, state: next });
  });

  // Automation Rules
  app.patch('/api/rules/:id', (req, res) => {
    const state = getCrmState();
    const { id } = req.params;
    const { enabled } = req.body as { enabled: boolean };
    const next = saveCrmState({
      ...state,
      automationRules: state.automationRules.map((r) =>
        r.id === id ? { ...r, enabled } : r
      ),
    });
    res.json({ state: next });
  });

  app.post('/api/rules/evaluate', (_req, res) => {
    const state = getCrmState();
    const nowIso = new Date().toISOString();
    const triggeredSummaries: string[] = [];
    const newActivities: Activity[] = [];
    let deals = [...state.deals];
    let contacts = [...state.contacts];
    let enrollments = [...state.enrollments];
    let rules = [...state.automationRules];

    // Rule 1: Idle Deal Risk Escalation (>7 days since lastActivityAt)
    const r1 = rules.find((r) => r.id === 'rule-1');
    if (r1?.enabled) {
      deals = deals.map((d) => {
        if (d.stage === 'Closed Won' || d.stage === 'Closed Lost') return d;
        const idleDays =
          (Date.now() - new Date(d.lastActivityAt).getTime()) / (1000 * 60 * 60 * 24);
        if (idleDays > 7 && d.riskLevel !== 'At Risk') {
          triggeredSummaries.push(`Flagged "${d.title}" At Risk (idle ${Math.round(idleDays)}d)`);
          newActivities.push({
            id: makeId('act'),
            dealId: d.id,
            contactId: d.primaryContactId,
            type: 'task',
            title: `Re-engage stalled deal: ${d.company}`,
            description: `Automatically created after ${Math.round(idleDays)} days without touchpoint.`,
            timestamp: nowIso,
            actor: 'Workflow Engine',
            completed: false,
            dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          });
          rules = rules.map((r) =>
            r.id === 'rule-1'
              ? { ...r, executionsCount: r.executionsCount + 1, lastTriggeredAt: nowIso }
              : r
          );
          return { ...d, riskLevel: 'At Risk' };
        }
        return d;
      });
    }

    // Rule 3: High-Intent Inbound Auto-Sequence (score >= 75 and Uncontacted)
    const r3 = rules.find((r) => r.id === 'rule-3');
    if (r3?.enabled) {
      const targetSeq = state.sequences.find((s) => s.active) ?? state.sequences[0];
      if (targetSeq) {
        contacts = contacts.map((c) => {
          if (c.leadScore >= 75 && c.status === 'Uncontacted') {
            enrollments = [
              {
                id: makeId('enr'),
                sequenceId: targetSeq.id,
                contactId: c.id,
                currentStepIndex: 0,
                status: 'Active',
                enrolledAt: nowIso,
                nextRunAt: nowIso,
              },
              ...enrollments,
            ];
            newActivities.push({
              id: makeId('act'),
              contactId: c.id,
              type: 'automation',
              title: `Auto-enrolled ${c.name} into "${targetSeq.name}"`,
              description: `Lead score ${c.leadScore}/100 met high-intent routing threshold.`,
              timestamp: nowIso,
              actor: 'Workflow Engine',
            });
            triggeredSummaries.push(
              `Auto-enrolled ${c.name} (${c.company}) into ${targetSeq.name}`
            );
            rules = rules.map((r) =>
              r.id === 'rule-3'
                ? { ...r, executionsCount: r.executionsCount + 1, lastTriggeredAt: nowIso }
                : r
            );
            return { ...c, status: 'In Sequence' };
          }
          return c;
        });
      }
    }

    const next = saveCrmState({
      ...state,
      deals,
      contacts,
      enrollments,
      automationRules: rules,
      activities: [...newActivities, ...state.activities],
    });
    res.json({ triggeredSummaries, state: next });
  });

  // Save analyzed call transcript & optionally apply to deal
  app.post('/api/transcripts', (req, res) => {
    const state = getCrmState();
    const payload = req.body as Omit<CallTranscriptAnalysis, 'id' | 'recordedAt'> & {
      applyToDeal?: boolean;
    };

    const record: CallTranscriptAnalysis = {
      id: makeId('tr'),
      dealId: payload.dealId,
      title: payload.title,
      recordedAt: new Date().toISOString(),
      durationMinutes: payload.durationMinutes || 25,
      participants: payload.participants || ['Claire Vance'],
      rawTranscript: payload.rawTranscript,
      executiveSummary: payload.executiveSummary,
      sentiment: payload.sentiment,
      objections: payload.objections || [],
      recommendedStage: payload.recommendedStage,
      meddicExtracted: payload.meddicExtracted,
      actionItems: payload.actionItems || [],
      appliedToDeal: Boolean(payload.applyToDeal && payload.dealId),
    };

    let updatedDeals = state.deals;
    const newActivities: Activity[] = [];

    if (record.dealId) {
      newActivities.push({
        id: makeId('act'),
        dealId: record.dealId,
        type: 'call',
        title: `Call analyzed: ${record.title}`,
        description: record.executiveSummary,
        timestamp: record.recordedAt,
        actor: 'Call Intelligence',
      });

      if (payload.applyToDeal) {
        updatedDeals = state.deals.map((d) =>
          d.id === record.dealId
            ? {
                ...d,
                stage: record.recommendedStage ?? d.stage,
                meddic: record.meddicExtracted ?? d.meddic,
                nextStep: record.actionItems[0] ?? d.nextStep,
                lastActivityAt: record.recordedAt,
              }
            : d
        );
        for (const item of record.actionItems.slice(0, 2)) {
          newActivities.push({
            id: makeId('act'),
            dealId: record.dealId,
            type: 'task',
            title: item,
            description: `Extracted from "${record.title}"`,
            timestamp: record.recordedAt,
            actor: 'Call Intelligence',
            completed: false,
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
              .toISOString()
              .slice(0, 10),
          });
        }
      }
    }

    const next = saveCrmState({
      ...state,
      deals: updatedDeals,
      transcripts: [record, ...state.transcripts],
      activities: [...newActivities, ...state.activities],
    });
    res.status(201).json({ transcript: record, state: next });
  });

  // --- Gemini AI Routes ---
  app.use('/api/ai', createAiRouter());

  // --- Vite / Static Serving ---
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian CRM server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
