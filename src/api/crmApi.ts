import type {
  AccountBrief,
  Activity,
  CallTranscriptAnalysis,
  Contact,
  CopilotResponse,
  CrmState,
  Deal,
  DealAnalysis,
  DealStage,
  LeadTier,
  MeddicProfile,
  ObjectionPlaybook,
  Sequence,
} from '../types/crm';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const crmApi = {
  getState: () => request<CrmState>('/api/crm/state'),

  resetState: () => request<CrmState>('/api/crm/reset', { method: 'POST' }),

  createDeal: (payload: Partial<Deal>) =>
    request<{ deal: Deal; state: CrmState }>('/api/deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDeal: (id: string, patch: Partial<Deal>) =>
    request<{ deal: Deal; state: CrmState }>(`/api/deals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteDeal: (id: string) =>
    request<{ state: CrmState }>(`/api/deals/${id}`, { method: 'DELETE' }),

  createContact: (payload: Partial<Contact>) =>
    request<{ contact: Contact; state: CrmState }>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateContact: (id: string, patch: Partial<Contact>) =>
    request<{ contact: Contact; state: CrmState }>(`/api/contacts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  createActivity: (payload: Partial<Activity>) =>
    request<{ activity: Activity; state: CrmState }>('/api/activities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleActivity: (id: string, completed: boolean) =>
    request<{ state: CrmState }>(`/api/activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  createSequence: (payload: Partial<Sequence>) =>
    request<{ sequence: Sequence; state: CrmState }>('/api/sequences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleSequence: (id: string, active: boolean) =>
    request<{ state: CrmState }>(`/api/sequences/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),

  enrollContact: (sequenceId: string, contactId: string, dealId?: string) =>
    request<{ state: CrmState }>(`/api/sequences/${sequenceId}/enroll`, {
      method: 'POST',
      body: JSON.stringify({ contactId, dealId }),
    }),

  runDueSequenceSteps: () =>
    request<{ executedCount: number; executedLogs: string[]; state: CrmState }>(
      '/api/sequences/run-due',
      { method: 'POST' }
    ),

  toggleRule: (id: string, enabled: boolean) =>
    request<{ state: CrmState }>(`/api/rules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),

  evaluateRules: () =>
    request<{ triggeredSummaries: string[]; state: CrmState }>('/api/rules/evaluate', {
      method: 'POST',
    }),

  saveTranscript: (
    payload: Omit<CallTranscriptAnalysis, 'id' | 'recordedAt' | 'appliedToDeal'> & {
      applyToDeal: boolean;
    }
  ) =>
    request<{ transcript: CallTranscriptAnalysis; state: CrmState }>('/api/transcripts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Gemini AI endpoints
  analyzeDeal: (dealId: string) =>
    request<DealAnalysis>('/api/ai/analyze-deal', {
      method: 'POST',
      body: JSON.stringify({ dealId }),
    }),

  draftEmail: (payload: {
    contactId?: string;
    dealId?: string;
    tone: string;
    objective: string;
  }) =>
    request<{ subject: string; body: string; rationale: string }>('/api/ai/draft-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeTranscript: (payload: { transcript: string; title: string; dealId?: string }) =>
    request<{
      executiveSummary: string;
      sentiment: 'Positive' | 'Neutral' | 'Cautious';
      objections: string[];
      recommendedStage: DealStage;
      meddicExtracted: MeddicProfile;
      actionItems: string[];
    }>('/api/ai/analyze-transcript', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  scoreLead: (contactId: string) =>
    request<{
      leadScore: number;
      fitTier: LeadTier;
      recommendedSequenceId: string;
      rationale: string;
    }>('/api/ai/score-lead', {
      method: 'POST',
      body: JSON.stringify({ contactId }),
    }),

  accountBrief: (payload: {
    company: string;
    dealTitle?: string;
    contactTitle?: string;
  }) =>
    request<AccountBrief>('/api/ai/account-brief', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  battlecard: (payload: { dealId: string; objection: string }) =>
    request<ObjectionPlaybook>('/api/ai/battlecard', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  personalizeStep: (payload: {
    sequenceId: string;
    contactId: string;
    stepIndex: number;
  }) =>
    request<{ subject: string; message: string }>('/api/ai/personalize-step', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  copilotQuery: (query: string) =>
    request<CopilotResponse>('/api/ai/copilot-query', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
};
