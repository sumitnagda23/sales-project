import {
  Play,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { crmApi } from '../api/crmApi';
import type { CrmState, Sequence, SequenceStep } from '../types/crm';

interface SequencesViewProps {
  state: CrmState;
  onToggleSequence: (id: string, active: boolean) => Promise<void>;
  onCreateSequence: (payload: Partial<Sequence>) => Promise<void>;
  onEnrollContact: (sequenceId: string, contactId: string) => Promise<void>;
  onRunDueSteps: () => Promise<void>;
  onToggleRule: (id: string, enabled: boolean) => Promise<void>;
  onEvaluateRules: () => Promise<void>;
  onLogPersonalizedTouch: (payload: {
    contactId: string;
    dealId?: string;
    title: string;
    description: string;
  }) => Promise<void>;
  busyAction: string | null;
}

export function SequencesView({
  state,
  onToggleSequence,
  onCreateSequence,
  onEnrollContact,
  onRunDueSteps,
  onToggleRule,
  onEvaluateRules,
  onLogPersonalizedTouch,
  busyAction,
}: SequencesViewProps) {
  const [showNewSeqModal, setShowNewSeqModal] = useState(false);
  const [seqName, setSeqName] = useState('');
  const [targetPersona, setTargetPersona] = useState('');
  const [step1Subject, setStep1Subject] = useState(
    'Quick benchmark for {{company}} operations'
  );
  const [step1Instruction, setStep1Instruction] = useState(
    'Reference recent intent signal and offer a 15-minute operational review.'
  );
  const [step2Subject, setStep2Subject] = useState(
    'ROI breakdown & implementation timeline'
  );
  const [step2Instruction, setStep2Instruction] = useState(
    'Send tailored 2-slide cost-saving summary and propose two meeting slots.'
  );

  const [enrollSeqId, setEnrollSeqId] = useState<string | null>(null);
  const [enrollContactId, setEnrollContactId] = useState(state.contacts[0]?.id ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tailoringId, setTailoringId] = useState<string | null>(null);
  const [tailoredPreview, setTailoredPreview] = useState<{
    contactId: string;
    contactName: string;
    dealId?: string;
    sequenceName: string;
    subject: string;
    message: string;
  } | null>(null);

  const handleCreateSeq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seqName.trim()) return;
    const steps: SequenceStep[] = [
      {
        id: `st-${Date.now()}-1`,
        dayOffset: 0,
        channel: 'Email',
        subjectTemplate: step1Subject.trim(),
        instruction: step1Instruction.trim(),
      },
      {
        id: `st-${Date.now()}-2`,
        dayOffset: 3,
        channel: 'Executive Task',
        subjectTemplate: step2Subject.trim(),
        instruction: step2Instruction.trim(),
      },
    ];
    await onCreateSequence({
      name: seqName.trim(),
      targetPersona: targetPersona.trim() || 'VP Operations / Executive Sponsor',
      active: true,
      steps,
    });
    setSeqName('');
    setTargetPersona('');
    setShowNewSeqModal(false);
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollSeqId || !enrollContactId) return;
    setErrorMsg(null);
    try {
      await onEnrollContact(enrollSeqId, enrollContactId);
      setEnrollSeqId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Enrollment failed.');
    }
  };

  const handleAiTailor = async (
    enrollmentId: string,
    sequenceId: string,
    sequenceName: string,
    contactId: string,
    contactName: string,
    stepIndex: number,
    dealId?: string
  ) => {
    setTailoringId(enrollmentId);
    setErrorMsg(null);
    try {
      const res = await crmApi.personalizeStep({
        sequenceId,
        contactId,
        stepIndex,
      });
      setTailoredPreview({
        contactId,
        contactName,
        dealId,
        sequenceName,
        subject: res.subject,
        message: res.message,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI step personalization failed.'
      );
    } finally {
      setTailoringId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-display font-semibold text-slate-900">
            Outreach Cadences & Trigger Automation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Run scheduled multi-touch cadences, personalize individual steps with AI, and enforce pipeline rules
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onRunDueSteps}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {busyAction === 'run-sequences' ? 'Running...' : 'Run Due Steps'}
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onEvaluateRules}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            {busyAction === 'eval-rules' ? 'Evaluating...' : 'Evaluate Rules Now'}
          </button>
          <button
            type="button"
            onClick={() => setShowNewSeqModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Sequence
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* AI Personalized Step Preview */}
      {tailoredPreview && (
        <section className="bg-white border border-blue-200 rounded-lg p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-blue-700">
                AI-Personalized Touchpoint · {tailoredPreview.sequenceName}
              </p>
              <h3 className="text-sm font-display font-semibold text-slate-900 mt-0.5">
                Recipient: {tailoredPreview.contactName}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setTailoredPreview(null)}
              aria-label="Close preview"
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2">
            <input
              type="text"
              value={tailoredPreview.subject}
              onChange={(e) =>
                setTailoredPreview({ ...tailoredPreview, subject: e.target.value })
              }
              className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <textarea
              rows={5}
              value={tailoredPreview.message}
              onChange={(e) =>
                setTailoredPreview({ ...tailoredPreview, message: e.target.value })
              }
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-800 leading-relaxed focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTailoredPreview(null)}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={async () => {
                await onLogPersonalizedTouch({
                  contactId: tailoredPreview.contactId,
                  dealId: tailoredPreview.dealId,
                  title: `Sent AI-personalized cadence step: ${tailoredPreview.subject}`,
                  description: tailoredPreview.message,
                });
                setTailoredPreview(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
            >
              <Send className="w-3.5 h-3.5" />
              Log & Send Personalized Touch
            </button>
          </div>
        </section>
      )}

      {/* Sequences Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {state.sequences.map((seq) => {
          const enrolled = state.enrollments.filter((e) => e.sequenceId === seq.id);
          const activeCount = enrolled.filter((e) => e.status === 'Active').length;

          return (
            <section
              key={seq.id}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-display font-semibold text-slate-900">
                      {seq.name}
                    </h3>
                    <span
                      className={`text-xs font-medium ${
                        seq.active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      · {seq.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Persona: {seq.targetPersona} ·{' '}
                    <span className="font-mono tabular-nums">
                      {seq.replyRate}% reply rate · {activeCount} enrolled
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEnrollContactId(state.contacts[0]?.id ?? '');
                      setEnrollSeqId(seq.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50"
                  >
                    <UserPlus className="w-3 h-3" />
                    Enroll
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSequence(seq.id, !seq.active)}
                    aria-label={seq.active ? 'Pause sequence' : 'Activate sequence'}
                    className="text-slate-600 hover:text-slate-900 p-1"
                  >
                    {seq.active ? (
                      <ToggleRight className="w-6 h-6 text-blue-700" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-slate-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* Cadence Steps */}
              <div className="divide-y divide-slate-200">
                {seq.steps.map((step, idx) => (
                  <div key={step.id} className="px-5 py-3 flex items-start gap-4">
                    <div className="font-mono text-xs text-slate-500 tabular-nums w-14 shrink-0 pt-0.5">
                      Day {step.dayOffset}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900">
                        {idx + 1}. {step.channel} — {step.subjectTemplate}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{step.instruction}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Enrolled Contacts */}
              {enrolled.length > 0 && (
                <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 space-y-2">
                  <p className="text-xs font-medium text-slate-500">
                    Enrolled Contacts ({enrolled.length})
                  </p>
                  <div className="divide-y divide-slate-200/70">
                    {enrolled.map((enr) => {
                      const contact = state.contacts.find((c) => c.id === enr.contactId);
                      return (
                        <div
                          key={enr.id}
                          className="py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-slate-800 font-medium truncate block">
                              {contact?.name ?? 'Unknown'} ({contact?.company})
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-slate-500">
                              {enr.status === 'Completed'
                                ? 'Completed'
                                : `Step ${enr.currentStepIndex + 1}/${seq.steps.length} · ${enr.status}`}
                            </span>
                          </div>
                          {enr.status === 'Active' && contact && (
                            <button
                              type="button"
                              disabled={tailoringId === enr.id}
                              onClick={() =>
                                handleAiTailor(
                                  enr.id,
                                  seq.id,
                                  seq.name,
                                  contact.id,
                                  contact.name,
                                  enr.currentStepIndex,
                                  enr.dealId
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-white border border-blue-200 rounded hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <Sparkles className="w-3 h-3" />
                              {tailoringId === enr.id
                                ? 'Tailoring...'
                                : 'AI-Tailor Next Touch'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Event-Driven Workflow Rules */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-display font-semibold text-slate-900">
            Event-Driven Workflow Rules
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Automated guardrails triggered on pipeline stage transitions, inactivity, and lead scores
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {state.automationRules.map((rule) => (
            <div
              key={rule.id}
              className="px-5 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-medium text-slate-900">{rule.name}</p>
                  <span
                    className={`text-xs font-medium ${
                      rule.enabled ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    · {rule.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  When: {rule.triggerDescription}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Then: {rule.actionDescription}
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {rule.executionsCount} runs
                </span>
                <button
                  type="button"
                  onClick={() => onToggleRule(rule.id, !rule.enabled)}
                  aria-label={`Toggle ${rule.name}`}
                  className="text-slate-600 hover:text-slate-900"
                >
                  {rule.enabled ? (
                    <ToggleRight className="w-6 h-6 text-blue-700" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* New Sequence Modal */}
      {showNewSeqModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create new sequence"
        >
          <form
            onSubmit={handleCreateSeq}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-4"
          >
            <h3 className="text-base font-display font-semibold text-slate-900">
              New Sales Automation Sequence
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Sequence Name
                </label>
                <input
                  required
                  type="text"
                  value={seqName}
                  onChange={(e) => setSeqName(e.target.value)}
                  placeholder="Q1 Logistics Executive Outreach"
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Target Persona
                </label>
                <input
                  type="text"
                  value={targetPersona}
                  onChange={(e) => setTargetPersona(e.target.value)}
                  placeholder="VP Supply Chain / COO"
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <p className="text-xs font-medium text-slate-700">Step 1 (Day 0 · Email)</p>
                <input
                  required
                  type="text"
                  value={step1Subject}
                  onChange={(e) => setStep1Subject(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                />
                <input
                  required
                  type="text"
                  value={step1Instruction}
                  onChange={(e) => setStep1Instruction(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  Step 2 (Day 3 · Executive Task)
                </p>
                <input
                  required
                  type="text"
                  value={step2Subject}
                  onChange={(e) => setStep2Subject(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                />
                <input
                  required
                  type="text"
                  value={step2Instruction}
                  onChange={(e) => setStep2Instruction(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewSeqModal(false)}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Create Sequence
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Enroll Modal */}
      {enrollSeqId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enroll contact in sequence"
        >
          <form
            onSubmit={handleEnroll}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-display font-semibold text-slate-900">
              Enroll Contact in Sequence
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Select Contact
              </label>
              <select
                value={enrollContactId}
                onChange={(e) => setEnrollContactId(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
              >
                {state.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.company}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEnrollSeqId(null)}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Enroll
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
