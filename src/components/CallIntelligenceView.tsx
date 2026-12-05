import { CheckCircle2, FileText, ShieldAlert, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { crmApi } from '../api/crmApi';
import type { CallTranscriptAnalysis, CrmState, DealStage, MeddicProfile } from '../types/crm';

interface CallIntelligenceViewProps {
  state: CrmState;
  onSaveTranscript: (
    payload: Omit<CallTranscriptAnalysis, 'id' | 'recordedAt' | 'appliedToDeal'> & {
      applyToDeal: boolean;
    }
  ) => Promise<void>;
}

const SAMPLE_CALL = {
  title: 'Helios BioSystems — Security & Residency Architecture Review',
  dealId: 'deal-2',
  transcript: `Claire Vance: Elena, thanks for bringing your information security lead onto today's call. Now that SOC2 Type II is cleared, what remains for the December 15 procurement committee?
Elena Rostova: Two items, Claire. First, our clinical compliance VP requires immutable FDA 21 CFR Part 11 audit logs stored strictly in US-East and Frankfurt regions with zero cross-region replication. Second, our budget envelope is capped at $115,000 annually for Year 1, and we need onboarding completed within 30 days so Q1 trials aren't delayed.
Claire Vance: Understood. We support dedicated single-region vault pinning for US-East and Frankfurt at no uplift, and our clinical implementation team guarantees a 21-day go-live SLA. If we attach the Data Residency Addendum and lock $112,500/year before Friday, can you take this to the December 15 committee as the final vendor?
Elena Rostova: Yes. Send the residency addendum by tomorrow at noon and I'll circulate the final MSA for committee sign-off.`,
};

interface PendingAnalysis {
  title: string;
  dealId?: string;
  rawTranscript: string;
  executiveSummary: string;
  sentiment: 'Positive' | 'Neutral' | 'Cautious';
  objections: string[];
  recommendedStage: DealStage;
  meddicExtracted: MeddicProfile;
  actionItems: string[];
}

export function CallIntelligenceView({
  state,
  onSaveTranscript,
}: CallIntelligenceViewProps) {
  const [title, setTitle] = useState('');
  const [dealId, setDealId] = useState(state.deals[0]?.id ?? '');
  const [rawTranscript, setRawTranscript] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingResult, setPendingResult] = useState<PendingAnalysis | null>(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string>(
    state.transcripts[0]?.id ?? ''
  );

  const selectedHistory = state.transcripts.find((t) => t.id === selectedHistoryId);

  const handleLoadSample = () => {
    setTitle(SAMPLE_CALL.title);
    setDealId(SAMPLE_CALL.dealId);
    setRawTranscript(SAMPLE_CALL.transcript);
    setPendingResult(null);
    setErrorMsg(null);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawTranscript.trim()) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await crmApi.analyzeTranscript({
        title: title.trim() || 'Enterprise Discovery Call',
        dealId: dealId || undefined,
        transcript: rawTranscript.trim(),
      });
      setPendingResult({
        title: title.trim() || 'Enterprise Discovery Call',
        dealId: dealId || undefined,
        rawTranscript: rawTranscript.trim(),
        ...res,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transcript analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (applyToDeal: boolean) => {
    if (!pendingResult) return;
    setSaving(true);
    try {
      await onSaveTranscript({
        dealId: pendingResult.dealId,
        title: pendingResult.title,
        durationMinutes: 28,
        participants: ['Claire Vance', 'Buyer Stakeholder'],
        rawTranscript: pendingResult.rawTranscript,
        executiveSummary: pendingResult.executiveSummary,
        sentiment: pendingResult.sentiment,
        objections: pendingResult.objections,
        recommendedStage: pendingResult.recommendedStage,
        meddicExtracted: pendingResult.meddicExtracted,
        actionItems: pendingResult.actionItems,
        applyToDeal,
      });
      setPendingResult(null);
      setTitle('');
      setRawTranscript('');
    } finally {
      setSaving(false);
    }
  };

  const displayed = pendingResult ?? selectedHistory;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 5 cols: Transcript Input + Saved Archive */}
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-display font-semibold text-slate-900">
                Analyze Call Transcript
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Extract MEDDIC fields, objections, and CRM tasks automatically
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadSample}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Load Sample Call
            </button>
          </div>

          <form onSubmit={handleAnalyze} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Call Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Northstar Procurement Sync"
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Link to Pipeline Deal
              </label>
              <select
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
              >
                <option value="">No linked deal</option>
                {state.deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.company} — {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Transcript / Meeting Notes
              </label>
              <textarea
                required
                rows={7}
                value={rawTranscript}
                onChange={(e) => setRawTranscript(e.target.value)}
                placeholder="Paste sales call transcript or detailed meeting notes..."
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-xs leading-relaxed text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={analyzing || rawTranscript.trim().length < 30}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {analyzing ? 'Extracting MEDDIC & Objections...' : 'Extract Call Intelligence'}
            </button>
          </form>
        </section>

        {/* Saved Calls Archive */}
        <section className="bg-white border border-slate-200 rounded-lg">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-xs font-display font-semibold text-slate-900">
              Analyzed Call History ({state.transcripts.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-200">
            {state.transcripts.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  setPendingResult(null);
                  setSelectedHistoryId(tr.id);
                }}
                className={`w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors ${
                  !pendingResult && selectedHistoryId === tr.id ? 'bg-slate-50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span
                    className={
                      tr.sentiment === 'Positive'
                        ? 'text-emerald-700 font-medium'
                        : tr.sentiment === 'Cautious'
                          ? 'text-amber-700 font-medium'
                          : 'text-slate-600 font-medium'
                    }
                  >
                    {tr.sentiment} Sentiment
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(tr.recordedAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 mt-1">{tr.title}</p>
                {tr.appliedToDeal && (
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    MEDDIC synced to deal
                  </p>
                )}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Right 7 cols: Structured Analysis Output */}
      <div className="lg:col-span-7">
        {!displayed ? (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
            <FileText className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-900 mt-3">
              No call selected
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Analyze a new transcript on the left or select a recorded call from history.
            </p>
          </div>
        ) : (
          <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            <div className="p-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  Recommended Stage: {displayed.recommendedStage} · Sentiment:{' '}
                  <span
                    className={
                      displayed.sentiment === 'Positive'
                        ? 'text-emerald-700 font-medium'
                        : displayed.sentiment === 'Cautious'
                          ? 'text-amber-700 font-medium'
                          : 'text-slate-700 font-medium'
                    }
                  >
                    {displayed.sentiment}
                  </span>
                </p>
                <h2 className="text-base font-display font-semibold text-slate-900 mt-1">
                  {displayed.title}
                </h2>
              </div>

              {pendingResult && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Save Only
                  </button>
                  <button
                    type="button"
                    disabled={saving || !pendingResult.dealId}
                    onClick={() => handleSave(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {saving ? 'Syncing...' : 'Save & Sync to Deal'}
                  </button>
                </div>
              )}
            </div>

            <div className="p-6 space-y-2">
              <h3 className="text-xs font-medium text-slate-500">Executive Summary</h3>
              <p className="text-sm text-slate-800 leading-relaxed">
                {displayed.executiveSummary}
              </p>
            </div>

            <div className="p-6 space-y-3">
              <h3 className="text-xs font-medium text-slate-500">
                Extracted MEDDIC Qualification
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="font-medium text-slate-500">Metrics</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.metrics}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Economic Buyer</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.economicBuyer}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Decision Criteria</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.decisionCriteria}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Decision Process</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.decisionProcess}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Identified Pain</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.identifyPain}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Champion</span>
                  <p className="text-slate-900 mt-0.5">
                    {displayed.meddicExtracted.champion}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-medium text-slate-500">
                  Objections & Risks
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                  {displayed.objections.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-medium text-slate-500">
                  Next Action Items
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800 list-disc pl-4">
                  {displayed.actionItems.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
