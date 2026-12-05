import { LayoutGrid, List, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Contact, CrmState, Deal, DealStage, RiskLevel } from '../types/crm';
import { ContactAvatar } from './ContactAvatar';

interface PipelineViewProps {
  state: CrmState;
  onSelectDeal: (deal: Deal) => void;
  onUpdateStage: (dealId: string, stage: DealStage) => Promise<void>;
  onOpenNewDeal: () => void;
}

const ACTIVE_STAGES: DealStage[] = [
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

export function PipelineView({
  state,
  onSelectDeal,
  onUpdateStage,
  onOpenNewDeal,
}: PipelineViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');

  const contactById = useMemo(
    () => new Map<string, Contact>(state.contacts.map((c) => [c.id, c])),
    [state.contacts]
  );

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.deals.filter((deal) => {
      if (riskFilter !== 'All' && deal.riskLevel !== riskFilter) return false;
      if (!q) return true;
      const contact = contactById.get(deal.primaryContactId);
      return (
        deal.title.toLowerCase().includes(q) ||
        deal.company.toLowerCase().includes(q) ||
        (contact?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.deals, search, riskFilter, contactById]);

  const riskTextClass = (risk: RiskLevel) =>
    risk === 'Healthy'
      ? 'text-emerald-700'
      : risk === 'Watch'
        ? 'text-amber-700'
        : 'text-red-700';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter deals, accounts, or contacts..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by deal health"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            {(['All', 'Healthy', 'Watch', 'At Risk'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  riskFilter === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === 'board'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
          </div>
        </div>
      </div>

      {filteredDeals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No opportunities match your filter
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Clear your search criteria or add a new opportunity to the pipeline.
          </p>
          <button
            type="button"
            onClick={onOpenNewDeal}
            className="mt-4 px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors"
          >
            New Opportunity
          </button>
        </div>
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {ACTIVE_STAGES.map((stage) => {
            const stageDeals = filteredDeals.filter((d) => d.stage === stage);
            const stageValue = stageDeals.reduce((sum, d) => sum + d.value, 0);

            return (
              <div
                key={stage}
                className="bg-slate-100/70 border border-slate-200 rounded-lg p-3 space-y-3 min-h-[380px]"
              >
                <div className="flex items-baseline justify-between gap-2 px-1">
                  <div>
                    <h3 className="text-xs font-display font-semibold text-slate-900">
                      {stage}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                      {stageDeals.length} · {formatCurrency(stageValue)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {stageDeals.map((deal) => {
                    const contact = contactById.get(deal.primaryContactId);
                    return (
                      <article
                        key={deal.id}
                        className="bg-white border border-slate-200 hover:border-slate-300 rounded-md p-3.5 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectDeal(deal)}
                          className="w-full text-left"
                        >
                          <p className="text-xs text-slate-500 truncate">{deal.company}</p>
                          <h4 className="text-sm font-display font-semibold text-slate-900 mt-0.5 leading-snug">
                            {deal.title}
                          </h4>

                          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(deal.value)}
                            </span>
                            <span className="text-slate-500">
                              {deal.probability}% · {deal.daysInStage}d
                            </span>
                          </div>

                          <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <ContactAvatar
                                name={contact?.name ?? deal.company}
                                src={contact?.avatarUrl}
                                size="sm"
                              />
                              <span className="text-xs text-slate-600 truncate">
                                {contact?.name ?? 'Unassigned'}
                              </span>
                            </div>
                            <span
                              className={`text-[11px] font-medium shrink-0 ${riskTextClass(
                                deal.riskLevel
                              )}`}
                            >
                              {deal.riskLevel}
                            </span>
                          </div>
                        </button>

                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <label className="sr-only" htmlFor={`stage-${deal.id}`}>
                            Move stage for {deal.title}
                          </label>
                          <select
                            id={`stage-${deal.id}`}
                            value={deal.stage}
                            onChange={(e) =>
                              onUpdateStage(deal.id, e.target.value as DealStage)
                            }
                            className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2 py-1 focus:outline-none focus:border-blue-600"
                          >
                            {ACTIVE_STAGES.map((s) => (
                              <option key={s} value={s}>
                                Stage: {s}
                              </option>
                            ))}
                            <option value="Closed Lost">Stage: Closed Lost</option>
                          </select>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-5">Opportunity</th>
                <th className="py-3 px-3">Primary Contact</th>
                <th className="py-3 px-3">Stage</th>
                <th className="py-3 px-3 text-right">Value</th>
                <th className="py-3 px-3 text-right">Probability</th>
                <th className="py-3 px-3 text-right">Close Date</th>
                <th className="py-3 px-5 text-right">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredDeals.map((deal) => {
                const contact = contactById.get(deal.primaryContactId);
                return (
                  <tr
                    key={deal.id}
                    onClick={() => onSelectDeal(deal)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900">{deal.title}</p>
                      <p className="text-xs text-slate-500">{deal.company}</p>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <ContactAvatar
                          name={contact?.name ?? deal.company}
                          src={contact?.avatarUrl}
                          size="sm"
                        />
                        <span className="text-xs text-slate-700">
                          {contact?.name ?? 'Unassigned'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      {deal.stage}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatCurrency(deal.value)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {deal.probability}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {deal.closeDate}
                    </td>
                    <td
                      className={`py-3 px-5 text-right text-xs font-medium whitespace-nowrap ${riskTextClass(
                        deal.riskLevel
                      )}`}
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
    </div>
  );
}
