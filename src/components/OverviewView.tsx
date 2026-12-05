import { ArrowUpRight, CheckSquare, Play, Square, Zap } from 'lucide-react';
import { useState } from 'react';
import type { Contact, CrmState, Deal, DealStage } from '../types/crm';
import { ContactAvatar } from './ContactAvatar';

interface OverviewViewProps {
  state: CrmState;
  onSelectDeal: (deal: Deal) => void;
  onToggleTask: (activityId: string, completed: boolean) => Promise<void>;
  onCreateTask: (title: string, dealId?: string) => Promise<void>;
  onRunSequences: () => Promise<void>;
  onEvaluateRules: () => Promise<void>;
  onNavigate: (tab: 'pipeline' | 'contacts' | 'sequences' | 'calls') => void;
  busyAction: string | null;
}

const QUARTERLY_QUOTA = 500000;
const FUNNEL_STAGES: DealStage[] = [
  'Discovery',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
];

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

function formatRelativeDate(iso: string): string {
  const diffDays = Math.floor(
    (Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1d ago';
  return `${diffDays}d ago`;
}

export function OverviewView({
  state,
  onSelectDeal,
  onToggleTask,
  onCreateTask,
  onRunSequences,
  onEvaluateRules,
  onNavigate,
  busyAction,
}: OverviewViewProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDealId, setNewTaskDealId] = useState<string>(state.deals[0]?.id ?? '');

  const activeDeals = state.deals.filter(
    (d) => d.stage !== 'Closed Won' && d.stage !== 'Closed Lost'
  );
  const closedWonDeals = state.deals.filter((d) => d.stage === 'Closed Won');

  const totalPipeline = activeDeals.reduce((sum, d) => sum + d.value, 0);
  const weightedForecast = activeDeals.reduce(
    (sum, d) => sum + Math.round((d.value * d.probability) / 100),
    0
  );
  const closedWonValue = closedWonDeals.reduce((sum, d) => sum + d.value, 0);
  const projectedAttainment = closedWonValue + weightedForecast;
  const activeEnrollments = state.enrollments.filter((e) => e.status === 'Active');

  const openTasks = state.activities.filter((a) => a.type === 'task');
  const recentFeed = state.activities.filter((a) => a.type !== 'task').slice(0, 6);

  const contactById = new Map<string, Contact>(
    state.contacts.map((c) => [c.id, c])
  );

  const stageSummary = FUNNEL_STAGES.map((stage) => {
    const dealsInStage = state.deals.filter((d) => d.stage === stage);
    const total = dealsInStage.reduce((s, d) => s + d.value, 0);
    return { stage, count: dealsInStage.length, total };
  });
  const maxStageTotal = Math.max(1, ...stageSummary.map((s) => s.total));

  const closedPct = Math.min(100, (closedWonValue / QUARTERLY_QUOTA) * 100);
  const weightedPct = Math.min(
    100 - closedPct,
    (weightedForecast / QUARTERLY_QUOTA) * 100
  );

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onCreateTask(newTaskTitle.trim(), newTaskDealId || undefined);
    setNewTaskTitle('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section
        aria-label="Key revenue metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Pipeline</p>
          <p className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {formatCurrency(totalPipeline)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {activeDeals.length} open opportunities
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Weighted Forecast</p>
          <p className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {formatCurrency(weightedForecast)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totalPipeline > 0
              ? `${Math.round((weightedForecast / totalPipeline) * 100)}% stage-weighted`
              : '0% stage-weighted'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Closed Won QTD</p>
          <p className="mt-2 text-2xl font-display font-semibold text-emerald-700 font-mono tabular-nums">
            {formatCurrency(closedWonValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {closedWonDeals.length} enterprise contracts signed
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Sequences</p>
          <p className="mt-2 text-2xl font-display font-semibold text-slate-900 font-mono tabular-nums">
            {activeEnrollments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {state.automationRules.filter((r) => r.enabled).length} workflow rules active
          </p>
        </div>
      </section>

      {/* Quota & Stage Velocity Distribution */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-display font-semibold text-slate-900">
                Q4 Quota Attainment
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Projected landing vs. {formatCurrency(QUARTERLY_QUOTA)} target
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {Math.round((projectedAttainment / QUARTERLY_QUOTA) * 100)}%
            </span>
          </div>

          <div
            className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden flex"
            role="img"
            aria-label={`Closed won ${formatCurrency(closedWonValue)} plus weighted pipeline ${formatCurrency(weightedForecast)} toward ${formatCurrency(QUARTERLY_QUOTA)} quota`}
          >
            <div
              style={{ width: `${closedPct}%` }}
              className="bg-emerald-600 h-full transition-all"
            />
            <div
              style={{ width: `${weightedPct}%` }}
              className="bg-blue-600 h-full transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-600 rounded-[2px] inline-block" />
              Closed {formatCurrency(closedWonValue)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 bg-blue-600 rounded-[2px] inline-block" />
              Weighted {formatCurrency(weightedForecast)}
            </span>
            <span className="text-slate-400">
              Gap {formatCurrency(Math.max(0, QUARTERLY_QUOTA - projectedAttainment))}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 lg:border-l lg:border-slate-200 lg:pl-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-display font-semibold text-slate-700">
              Pipeline Distribution by Stage
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Inspect Funnel
            </button>
          </div>
          <div className="grid grid-cols-5 gap-3 items-end">
            {stageSummary.map((item) => {
              const barPct = Math.max(8, Math.round((item.total / maxStageTotal) * 100));
              const isWon = item.stage === 'Closed Won';
              return (
                <button
                  key={item.stage}
                  type="button"
                  onClick={() => onNavigate('pipeline')}
                  className="text-left group space-y-1.5 focus:outline-none"
                >
                  <div className="h-14 flex items-end bg-slate-50 border border-slate-200/70 rounded-sm p-1">
                    <div
                      style={{ height: `${barPct}%` }}
                      className={`w-full rounded-[2px] transition-colors ${
                        isWon
                          ? 'bg-emerald-600 group-hover:bg-emerald-700'
                          : 'bg-slate-800 group-hover:bg-blue-700'
                      }`}
                    />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-700 truncate">
                      {item.stage}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {formatCurrency(item.total)} · {item.count}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Priority Opportunities & Tasks */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Active Opportunities
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any deal to open MEDDIC qualification, AI risk audit, and live account intelligence
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pipeline')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                Open Pipeline
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeDeals.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-600">No active deals in pipeline.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                      <th className="py-2.5 px-5">Opportunity</th>
                      <th className="py-2.5 px-3">Stage</th>
                      <th className="py-2.5 px-3 text-right">Value</th>
                      <th className="py-2.5 px-3 text-right">Prob.</th>
                      <th className="py-2.5 px-5 text-right">Health</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {activeDeals.map((deal) => {
                      const contact = contactById.get(deal.primaryContactId);
                      const healthColor =
                        deal.riskLevel === 'Healthy'
                          ? 'text-emerald-700'
                          : deal.riskLevel === 'Watch'
                            ? 'text-amber-700'
                            : 'text-red-700';

                      return (
                        <tr
                          key={deal.id}
                          onClick={() => onSelectDeal(deal)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-5">
                            <div className="flex items-center gap-3 min-w-0">
                              <ContactAvatar
                                name={contact?.name ?? deal.company}
                                src={contact?.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate">
                                  {deal.title}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  {deal.company}
                                  <span aria-hidden="true"> · </span>
                                  {contact?.name ?? 'Unassigned'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                            {deal.stage}
                            <span className="text-slate-400 tabular-nums">
                              {' '}
                              · {deal.daysInStage}d
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCurrency(deal.value)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {deal.probability}%
                          </td>
                          <td
                            className={`py-3 px-5 text-right text-xs font-medium whitespace-nowrap ${healthColor}`}
                          >
                            {deal.riskLevel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Task Execution Queue */}
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Follow-up Tasks
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Action items generated by reps, call intelligence, and workflow rules
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {openTasks.filter((t) => !t.completed).length} open
              </span>
            </div>

            <form
              onSubmit={handleAddTask}
              className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add follow-up task..."
                className="flex-1 min-w-[180px] bg-white border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <select
                value={newTaskDealId}
                onChange={(e) => setNewTaskDealId(e.target.value)}
                aria-label="Link task to deal"
                className="bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:border-blue-600 max-w-[180px]"
              >
                <option value="">No linked deal</option>
                {activeDeals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.company}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Add Task
              </button>
            </form>

            <div className="divide-y divide-slate-200">
              {openTasks.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  All caught up. Add a task above or run automation rules.
                </div>
              ) : (
                openTasks.slice(0, 6).map((task) => {
                  const linkedDeal = state.deals.find((d) => d.id === task.dealId);
                  return (
                    <div
                      key={task.id}
                      className="px-5 py-3 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id, !task.completed)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1"
                      >
                        {task.completed ? (
                          <CheckSquare className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 hover:text-blue-700 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {linkedDeal ? `${linkedDeal.company} · ` : ''}
                            {task.actor}
                            {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                          </p>
                        </div>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right 5 cols: Automation Controls & Recent Timeline */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-display font-semibold text-slate-900">
                  Sales Automation Runner
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Execute due outreach steps and evaluate pipeline rules
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sequences')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Configure
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onRunSequences}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  {busyAction === 'run-sequences' ? 'Executing...' : 'Run Due Sequence Steps'}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onEvaluateRules}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-600" />
                  {busyAction === 'eval-rules' ? 'Evaluating...' : 'Evaluate Workflow Rules'}
                </button>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Active Sequence Queue ({activeEnrollments.length})
                </p>
                {activeEnrollments.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No contacts currently waiting for sequence execution.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeEnrollments.slice(0, 4).map((enr) => {
                      const contact = contactById.get(enr.contactId);
                      const seq = state.sequences.find((s) => s.id === enr.sequenceId);
                      const step = seq?.steps[enr.currentStepIndex];
                      return (
                        <div key={enr.id} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {contact?.name ?? 'Contact'} · {contact?.company}
                            </p>
                            <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                              Step {enr.currentStepIndex + 1}/{seq?.steps.length ?? 1}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {seq?.name} — Next: {step?.channel ?? 'Completed'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-display font-semibold text-slate-900">
                Recent Revenue Activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calls')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Call Intelligence
              </button>
            </div>
            <div className="divide-y divide-slate-200">
              {recentFeed.map((act) => (
                <div key={act.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700 capitalize">
                      {act.type} · {act.actor}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatRelativeDate(act.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1">{act.title}</p>
                  {act.description && (
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                      {act.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
