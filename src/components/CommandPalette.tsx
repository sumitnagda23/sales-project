import { ArrowRight, Search, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { crmApi } from '../api/crmApi';
import type { Contact, CopilotResponse, CrmState, Deal } from '../types/crm';

interface CommandPaletteProps {
  state: CrmState;
  onClose: () => void;
  onSelectDeal: (deal: Deal) => void;
  onNavigate: (tab: 'overview' | 'pipeline' | 'contacts' | 'sequences' | 'calls') => void;
  onOpenEmailForContact: (contact: Contact) => void;
  onNewDeal: () => void;
}

const SUGGESTED_PROMPTS = [
  'Which deals are slipping or at risk right now and what should I do next?',
  'Summarize my Q4 pipeline coverage and highest-leverage closings.',
  'Which contacts have strong buying intent but no active meeting?',
];

export function CommandPalette({
  state,
  onClose,
  onSelectDeal,
  onNavigate,
  onOpenEmailForContact,
  onNewDeal,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [askingAi, setAskingAi] = useState(false);
  const [aiResponse, setAiResponse] = useState<CopilotResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const trimmed = query.trim().toLowerCase();

  const matchedDeals = useMemo(() => {
    if (!trimmed) return state.deals.slice(0, 3);
    return state.deals
      .filter(
        (d) =>
          d.title.toLowerCase().includes(trimmed) ||
          d.company.toLowerCase().includes(trimmed) ||
          d.stage.toLowerCase().includes(trimmed)
      )
      .slice(0, 4);
  }, [state.deals, trimmed]);

  const matchedContacts = useMemo(() => {
    if (!trimmed) return state.contacts.slice(0, 3);
    return state.contacts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(trimmed) ||
          c.company.toLowerCase().includes(trimmed) ||
          c.title.toLowerCase().includes(trimmed)
      )
      .slice(0, 4);
  }, [state.contacts, trimmed]);

  const runCopilot = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;
    setAskingAi(true);
    setAiError(null);
    try {
      const res = await crmApi.copilotQuery(clean);
      setAiResponse(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Copilot query failed.');
    } finally {
      setAskingAi(false);
    }
  };

  const handleActionJump = (
    targetType: 'deal' | 'contact' | 'sequence' | 'view',
    targetId: string
  ) => {
    if (targetType === 'deal') {
      const deal = state.deals.find((d) => d.id === targetId);
      if (deal) {
        onSelectDeal(deal);
        onClose();
        return;
      }
    }
    if (targetType === 'contact') {
      const contact = state.contacts.find((c) => c.id === targetId);
      if (contact) {
        onOpenEmailForContact(contact);
        onClose();
        return;
      }
    }
    if (targetType === 'sequence') {
      onNavigate('sequences');
      onClose();
      return;
    }
    if (
      targetId === 'overview' ||
      targetId === 'pipeline' ||
      targetId === 'contacts' ||
      targetId === 'sequences' ||
      targetId === 'calls'
    ) {
      onNavigate(targetId);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command and Revenue Copilot"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search & Copilot Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runCopilot(query);
          }}
          className="px-4 py-3 border-b border-slate-200 flex items-center gap-3"
        >
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (aiResponse) setAiResponse(null);
            }}
            placeholder="Jump to a deal or contact, or ask Revenue Copilot a question..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {query.trim().length > 2 && (
            <button
              type="submit"
              disabled={askingAi}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              {askingAi ? 'Analyzing...' : 'Ask Copilot'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </form>

        <div className="overflow-y-auto divide-y divide-slate-200">
          {/* Error */}
          {aiError && (
            <div className="p-4 bg-red-50 text-xs text-red-800 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {/* Copilot Answer */}
          {aiResponse && (
            <div className="p-5 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-display font-semibold text-blue-800">
                  Revenue Copilot Brief
                </span>
                <button
                  type="button"
                  onClick={() => setAiResponse(null)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {aiResponse.answer}
              </p>
              {aiResponse.recommendedActions.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {aiResponse.recommendedActions.map((act, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleActionJump(act.targetType, act.targetId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md hover:border-blue-600 hover:text-blue-700 transition-colors"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Suggested AI Questions */}
          {!trimmed && !aiResponse && (
            <div className="p-4 space-y-2">
              <p className="text-[11px] font-medium text-slate-500">
                Revenue Intelligence Queries
              </p>
              <div className="space-y-1">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setQuery(p);
                      void runCopilot(p);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 rounded-md flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="truncate">{p}</span>
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Deals */}
          {matchedDeals.length > 0 && (
            <div className="p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500">Opportunities</p>
              {matchedDeals.map((deal) => (
                <button
                  key={deal.id}
                  type="button"
                  onClick={() => {
                    onSelectDeal(deal);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-50 flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {deal.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {deal.company} · {deal.stage}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-800 tabular-nums shrink-0">
                    ${deal.value.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Matching Contacts */}
          {matchedContacts.length > 0 && (
            <div className="p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-slate-500">Contacts</p>
              {matchedContacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => {
                    onOpenEmailForContact(contact);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-50 flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {contact.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {contact.title} · {contact.company}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                    Score {contact.leadScore}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Quick Workspace Actions */}
          <div className="p-3 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNewDeal();
                }}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded hover:border-slate-300 text-slate-700 font-medium"
              >
                + New Opportunity
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('calls');
                  onClose();
                }}
                className="px-2.5 py-1 bg-white border border-slate-200 rounded hover:border-slate-300 text-slate-700 font-medium"
              >
                Analyze Call Transcript
              </button>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              ESC to close · Enter to ask Copilot
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
