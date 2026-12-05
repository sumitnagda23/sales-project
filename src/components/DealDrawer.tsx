import {
  ExternalLink,
  Globe,
  Mail,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { crmApi } from '../api/crmApi';
import type {
  AccountBrief,
  Contact,
  CrmState,
  Deal,
  DealAnalysis,
  DealStage,
  ForecastCategory,
  MeddicProfile,
  ObjectionPlaybook,
} from '../types/crm';
import { ContactAvatar } from './ContactAvatar';

interface DealDrawerProps {
  deal: Deal;
  state: CrmState;
  onClose: () => void;
  onUpdateDeal: (dealId: string, patch: Partial<Deal>) => Promise<void>;
  onCreateActivity: (payload: {
    dealId: string;
    contactId?: string;
    type: 'email' | 'call' | 'task' | 'note';
    title: string;
    description: string;
  }) => Promise<void>;
}

const STAGES: DealStage[] = [
  'Discovery',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

const FORECAST_CATS: ForecastCategory[] = [
  'Commit',
  'Best Case',
  'Pipeline',
  'Closed',
];

const COMMON_OBJECTIONS = [
  'CFO sign-off threshold & budget freeze',
  'Data residency & security compliance review',
  'Implementation timeline & internal engineering bandwidth',
];

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

export function DealDrawer({
  deal,
  state,
  onClose,
  onUpdateDeal,
  onCreateActivity,
}: DealDrawerProps) {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'ai-advisor' | 'account-intel' | 'email'
  >('overview');
  const [analysis, setAnalysis] = useState<DealAnalysis | undefined>(deal.aiAnalysis);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [accountBrief, setAccountBrief] = useState<AccountBrief | undefined>(
    deal.accountBrief
  );
  const [researching, setResearching] = useState(false);

  const [objectionInput, setObjectionInput] = useState(COMMON_OBJECTIONS[0]);
  const [playbook, setPlaybook] = useState<ObjectionPlaybook | null>(null);
  const [coaching, setCoaching] = useState(false);

  const [tone, setTone] = useState('Executive Brief');
  const [objective, setObjective] = useState(deal.nextStep);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftRationale, setDraftRationale] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [emailLoggedMsg, setEmailLoggedMsg] = useState<string | null>(null);

  const [meddic, setMeddic] = useState<MeddicProfile>(deal.meddic);
  const [savingMeddic, setSavingMeddic] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    setAnalysis(deal.aiAnalysis);
    setAccountBrief(deal.accountBrief);
    setMeddic(deal.meddic);
    setObjective(deal.nextStep);
    setPlaybook(null);
    setAiError(null);
  }, [deal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const primaryContact: Contact | undefined = state.contacts.find(
    (c) => c.id === deal.primaryContactId
  );
  const dealActivities = state.activities.filter((a) => a.dealId === deal.id);

  const meddicFields = Object.values(meddic);
  const verifiedMeddicCount = meddicFields.filter(
    (v) =>
      v.trim().length > 0 &&
      !/pending|unconfirmed|to be |unidentified/i.test(v)
  ).length;

  const handleRunAudit = async () => {
    setAnalyzing(true);
    setAiError(null);
    try {
      const result = await crmApi.analyzeDeal(deal.id);
      setAnalysis(result);
      await onUpdateDeal(deal.id, { aiAnalysis: result });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to analyze deal.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateBattlecard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objectionInput.trim()) return;
    setCoaching(true);
    setAiError(null);
    try {
      const res = await crmApi.battlecard({
        dealId: deal.id,
        objection: objectionInput.trim(),
      });
      setPlaybook(res);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Failed to generate negotiation battlecard.'
      );
    } finally {
      setCoaching(false);
    }
  };

  const handleResearchAccount = async () => {
    setResearching(true);
    setAiError(null);
    try {
      const brief = await crmApi.accountBrief({
        company: deal.company,
        dealTitle: deal.title,
        contactTitle: primaryContact?.title,
      });
      setAccountBrief(brief);
      await onUpdateDeal(deal.id, { accountBrief: brief });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Account research failed.');
    } finally {
      setResearching(false);
    }
  };

  const handleDraftEmail = async (customObjective?: string) => {
    setDrafting(true);
    setAiError(null);
    setEmailLoggedMsg(null);
    try {
      const res = await crmApi.draftEmail({
        dealId: deal.id,
        contactId: deal.primaryContactId,
        tone,
        objective: customObjective ?? objective,
      });
      setDraftSubject(res.subject);
      setDraftBody(res.body);
      setDraftRationale(res.rationale);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to draft email.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSendAndLogEmail = async () => {
    if (!draftSubject.trim() || !draftBody.trim()) return;
    await onCreateActivity({
      dealId: deal.id,
      contactId: deal.primaryContactId,
      type: 'email',
      title: `Sent email: ${draftSubject.trim()}`,
      description: draftBody.trim(),
    });
    setEmailLoggedMsg('Email logged to deal timeline and contact touchpoint updated.');
  };

  const handleSaveMeddic = async () => {
    setSavingMeddic(true);
    try {
      await onUpdateDeal(deal.id, { meddic });
    } finally {
      setSavingMeddic(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await onCreateActivity({
      dealId: deal.id,
      contactId: deal.primaryContactId,
      type: 'note',
      title: 'Deal note logged',
      description: noteInput.trim(),
    });
    setNoteInput('');
  };

  const defaultForecast: ForecastCategory =
    deal.stage === 'Closed Won'
      ? 'Closed'
      : deal.stage === 'Negotiation'
        ? 'Commit'
        : deal.stage === 'Proposal'
          ? 'Best Case'
          : 'Pipeline';

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Deal details for ${deal.title}`}
    >
      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              {deal.company} · Owner: {deal.ownerName}
            </p>
            <h2 className="text-lg font-display font-semibold text-slate-900 mt-0.5 truncate">
              {deal.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              <span className="font-semibold text-slate-900">
                {formatCurrency(deal.value)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{deal.probability}% probability</span>
              <span aria-hidden="true">·</span>
              <span>Close {deal.closeDate}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  deal.riskLevel === 'Healthy'
                    ? 'text-emerald-700 font-sans font-medium'
                    : deal.riskLevel === 'Watch'
                      ? 'text-amber-700 font-sans font-medium'
                      : 'text-red-700 font-sans font-medium'
                }
              >
                {deal.riskLevel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close deal drawer"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stage & Navigation Bar */}
        <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md overflow-x-auto">
            {(
              [
                ['overview', 'MEDDIC & Timeline'],
                ['ai-advisor', 'AI Deal Coach'],
                ['account-intel', 'Web Research'],
                ['email', 'AI Email'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Forecast category"
              value={deal.forecastCategory ?? defaultForecast}
              onChange={(e) =>
                onUpdateDeal(deal.id, {
                  forecastCategory: e.target.value as ForecastCategory,
                })
              }
              className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-700 focus:outline-none focus:border-blue-600"
            >
              {FORECAST_CATS.map((fc) => (
                <option key={fc} value={fc}>
                  {fc}
                </option>
              ))}
            </select>

            <select
              aria-label="Deal stage"
              value={deal.stage}
              onChange={(e) =>
                onUpdateDeal(deal.id, { stage: e.target.value as DealStage })
              }
              className="bg-white border border-slate-200 rounded-md px-2.5 py-1 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {aiError && (
            <div className="p-3.5 border border-red-200 bg-red-50 rounded-md text-xs text-red-800 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <div>
                <p className="font-medium">AI Request Error</p>
                <p className="mt-0.5">{aiError}</p>
              </div>
            </div>
          )}

          {primaryContact && (
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <ContactAvatar
                  name={primaryContact.name}
                  src={primaryContact.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {primaryContact.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {primaryContact.title} · {primaryContact.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('email');
                  if (!draftBody) {
                    void handleDraftEmail();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                Draft Email
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* MEDDIC Qualification */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-display font-semibold text-slate-900">
                      MEDDIC Qualification
                    </h3>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {verifiedMeddicCount} of 6 qualification pillars verified
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingMeddic}
                    onClick={handleSaveMeddic}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {savingMeddic ? 'Saving...' : 'Save Qualification'}
                  </button>
                </div>

                {/* MEDDIC verification bar */}
                <div className="grid grid-cols-6 gap-1">
                  {meddicFields.map((val, idx) => {
                    const ok =
                      val.trim().length > 0 &&
                      !/pending|unconfirmed|to be |unidentified/i.test(val);
                    return (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-xs ${
                          ok ? 'bg-emerald-600' : 'bg-slate-200'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {(
                    [
                      ['metrics', 'Metrics'],
                      ['economicBuyer', 'Economic Buyer'],
                      ['decisionCriteria', 'Decision Criteria'],
                      ['decisionProcess', 'Decision Process'],
                      ['identifyPain', 'Identified Pain'],
                      ['champion', 'Internal Champion'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field} className="space-y-1">
                      <label className="block text-xs font-medium text-slate-600">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={meddic[field]}
                        onChange={(e) =>
                          setMeddic((prev) => ({ ...prev, [field]: e.target.value }))
                        }
                        className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* Activity Timeline */}
              <section className="pt-5 border-t border-slate-200 space-y-4">
                <h3 className="text-sm font-display font-semibold text-slate-900">
                  Deal Timeline
                </h3>
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Log a call summary or internal deal note..."
                    className="flex-1 bg-white border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
                  >
                    Log Note
                  </button>
                </form>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {dealActivities.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">
                      No timeline events recorded yet.
                    </p>
                  ) : (
                    dealActivities.map((act) => (
                      <div key={act.id} className="p-3.5">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-medium text-slate-700 capitalize">
                            {act.type} · {act.actor}
                          </span>
                          <span className="font-mono tabular-nums">
                            {new Date(act.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-slate-900 mt-1">
                          {act.title}
                        </p>
                        {act.description && (
                          <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">
                            {act.description}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'ai-advisor' && (
            <div className="space-y-6">
              {/* Risk Audit */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-display font-semibold text-slate-900">
                      Deal Risk & Next-Best-Action Audit
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Evaluates MEDDIC coverage, velocity, and recent buyer engagement
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={handleRunAudit}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {analyzing ? 'Analyzing Deal...' : 'Run AI Deal Audit'}
                  </button>
                </div>

                {!analysis ? (
                  <div className="p-6 border border-dashed border-slate-300 rounded-lg text-center">
                    <p className="text-sm font-medium text-slate-900">
                      No AI diagnostic run yet
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      Run an audit to uncover MEDDIC blind spots, calibrate win
                      probability, and generate prioritized next actions.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 p-4 border border-slate-200 rounded-lg bg-slate-50/70">
                      <div>
                        <p className="text-xs text-slate-500">Assessed Risk State</p>
                        <p
                          className={`text-base font-display font-semibold mt-1 ${
                            analysis.riskLevel === 'Healthy'
                              ? 'text-emerald-700'
                              : analysis.riskLevel === 'Watch'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {analysis.riskLevel}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-500">
                            Recommended Probability
                          </p>
                          <p className="text-base font-mono font-semibold text-slate-900 tabular-nums mt-1">
                            {analysis.recommendedProbability}%
                          </p>
                        </div>
                        {analysis.recommendedProbability !== deal.probability && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateDeal(deal.id, {
                                probability: analysis.recommendedProbability,
                                riskLevel: analysis.riskLevel,
                              })
                            }
                            className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap"
                          >
                            Apply to Deal
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-medium text-slate-500">
                        Momentum Assessment
                      </h4>
                      <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                        {analysis.momentumSummary}
                      </p>
                    </div>

                    <div>
                      <h4 className="text-xs font-medium text-slate-500">
                        Identified Risk Signals
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                        {analysis.riskSignals.map((sig, i) => (
                          <li key={i}>{sig}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-xs font-medium text-slate-500">
                        Recommended Next Actions
                      </h4>
                      <div className="mt-2 divide-y divide-slate-200 border border-slate-200 rounded-md">
                        {analysis.nextBestActions.map((act, i) => (
                          <div
                            key={i}
                            className="p-3.5 flex items-start justify-between gap-4"
                          >
                            <div>
                              <p className="text-sm font-medium text-slate-900">
                                {act.title}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {act.priority} priority · {act.rationale}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (act.ownerActionType === 'email') {
                                  setObjective(act.title);
                                  setActiveTab('email');
                                  void handleDraftEmail(act.title);
                                } else {
                                  void onCreateActivity({
                                    dealId: deal.id,
                                    contactId: deal.primaryContactId,
                                    type: 'task',
                                    title: act.title,
                                    description: act.rationale,
                                  });
                                }
                              }}
                              className="px-3 py-1 text-xs font-medium text-blue-700 border border-blue-200 bg-blue-50/50 hover:bg-blue-50 rounded whitespace-nowrap shrink-0"
                            >
                              {act.ownerActionType === 'email'
                                ? 'Draft Email'
                                : 'Queue Task'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Negotiation & Objection Coach */}
              <section className="pt-5 border-t border-slate-200 space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-slate-700" />
                  <div>
                    <h3 className="text-sm font-display font-semibold text-slate-900">
                      Negotiation & Objection Battlecard
                    </h3>
                    <p className="text-xs text-slate-500">
                      Generate a deal-specific counter-narrative anchored in verified MEDDIC metrics
                    </p>
                  </div>
                </div>

                <form onSubmit={handleGenerateBattlecard} className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_OBJECTIONS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setObjectionInput(preset)}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                          objectionInput === preset
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={objectionInput}
                      onChange={(e) => setObjectionInput(e.target.value)}
                      placeholder="Enter specific buyer objection..."
                      className="flex-1 bg-white border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={coaching || !objectionInput.trim()}
                      className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {coaching ? 'Generating...' : 'Build Playbook'}
                    </button>
                  </div>
                </form>

                {playbook && (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-slate-50/50">
                    <div className="p-4">
                      <p className="text-xs font-medium text-slate-500">
                        1. Acknowledge & Reframe
                      </p>
                      <p className="text-sm text-slate-900 mt-1 leading-relaxed">
                        {playbook.reframe}
                      </p>
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-medium text-slate-500">
                        2. Proof Point to Cite
                      </p>
                      <p className="text-sm text-slate-900 mt-1 leading-relaxed">
                        {playbook.proofPoint}
                      </p>
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-medium text-slate-500">
                        3. Commitment Question
                      </p>
                      <p className="text-sm font-medium text-blue-900 mt-1">
                        {playbook.closingQuestion}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'account-intel' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-display font-semibold text-slate-900">
                    Live Web-Grounded Account Intelligence
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real-time public context and tailored discovery angles for {deal.company}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={researching}
                  onClick={handleResearchAccount}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5" />
                  {researching ? 'Searching Web...' : 'Research Account Signals'}
                </button>
              </div>

              {!accountBrief ? (
                <div className="p-8 border border-dashed border-slate-300 rounded-lg text-center">
                  <Globe className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-900 mt-3">
                    No live account brief generated yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Pull live web-grounded strategic signals, operational triggers, and
                    discovery questions for {deal.company} before your next executive call.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-4 py-3 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      Grounded Executive Brief · {accountBrief.company}
                    </span>
                    <span className="font-mono tabular-nums">
                      {new Date(accountBrief.generatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="p-5 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {accountBrief.summary}
                  </div>
                  {accountBrief.sources.length > 0 && (
                    <div className="p-4 bg-slate-50/50 space-y-2">
                      <p className="text-xs font-medium text-slate-500">
                        Verified Web Sources
                      </p>
                      <ul className="space-y-1.5">
                        {accountBrief.sources.map((src, idx) => (
                          <li key={idx}>
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-800 hover:underline break-all"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span>{src.title}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {activeTab === 'email' && (
            <section className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tone
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    <option>Executive Brief</option>
                    <option>Consultative</option>
                    <option>Direct Check-in</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Outreach Objective
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={objective}
                      onChange={(e) => setObjective(e.target.value)}
                      className="flex-1 bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      disabled={drafting}
                      onClick={() => handleDraftEmail()}
                      className="px-3.5 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {drafting ? 'Drafting...' : 'Generate Draft'}
                    </button>
                  </div>
                </div>
              </div>

              {draftRationale && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  Framing rationale: {draftRationale}
                </p>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    placeholder="Subject line..."
                    className="w-full bg-white border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Message Body
                  </label>
                  <textarea
                    rows={8}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Click Generate Draft to compose a personalized email grounded in this deal's context..."
                    className="w-full bg-white border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 leading-relaxed focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {emailLoggedMsg && (
                <p className="text-xs font-medium text-emerald-700">{emailLoggedMsg}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!draftSubject.trim() || !draftBody.trim()}
                  onClick={handleSendAndLogEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Log & Send Email
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
