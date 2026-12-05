import {
  BarChart3,
  Kanban,
  Menu,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { crmApi } from './api/crmApi';
import { CallIntelligenceView } from './components/CallIntelligenceView';
import { CommandPalette } from './components/CommandPalette';
import { ContactAvatar } from './components/ContactAvatar';
import { ContactsView } from './components/ContactsView';
import { DealDrawer } from './components/DealDrawer';
import { EmailModal } from './components/EmailModal';
import { NewDealModal } from './components/NewDealModal';
import { OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { SequencesView } from './components/SequencesView';
import type { Contact, CrmState, Deal, DealStage } from './types/crm';

type NavTab = 'overview' | 'pipeline' | 'contacts' | 'sequences' | 'calls';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'pipeline', label: 'Pipeline', icon: Kanban },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'sequences', label: 'Sequences', icon: Workflow },
  { id: 'calls', label: 'Call Intelligence', icon: Mic },
];

const TAB_LABELS: Record<NavTab, string> = {
  overview: 'Overview',
  pipeline: 'Pipeline',
  contacts: 'Contacts',
  sequences: 'Sequences & Automation',
  calls: 'Call Intelligence',
};

export default function App() {
  const [state, setState] = useState<CrmState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [commandOpen, setCommandOpen] = useState(false);
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);
  const [showNewDealModal, setShowNewDealModal] = useState(false);
  const [emailModalContact, setEmailModalContact] = useState<Contact | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await crmApi.getState();
      setState(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load CRM workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 5000);
  };

  const selectedDeal =
    state?.deals.find((d) => d.id === selectedDealId) ?? null;

  const handleUpdateDeal = async (dealId: string, patch: Partial<Deal>) => {
    const res = await crmApi.updateDeal(dealId, patch);
    setState(res.state);
    if (patch.stage) {
      showNotice(`Moved "${res.deal.title}" to ${patch.stage}.`);
    }
  };

  const handleCreateDeal = async (payload: Partial<Deal>) => {
    const res = await crmApi.createDeal(payload);
    setState(res.state);
    showNotice(`Created opportunity "${res.deal.title}".`);
  };

  const handleToggleTask = async (activityId: string, completed: boolean) => {
    const res = await crmApi.toggleActivity(activityId, completed);
    setState(res.state);
  };

  const handleCreateTask = async (title: string, dealId?: string) => {
    const res = await crmApi.createActivity({
      title,
      dealId,
      type: 'task',
      description: 'Follow-up task added from Overview.',
    });
    setState(res.state);
  };

  const handleRunSequences = async () => {
    setBusyAction('run-sequences');
    try {
      const res = await crmApi.runDueSequenceSteps();
      setState(res.state);
      showNotice(
        res.executedCount > 0
          ? `Executed ${res.executedCount} due sequence step(s).`
          : 'No active enrollments had pending steps to run.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleEvaluateRules = async () => {
    setBusyAction('eval-rules');
    try {
      const res = await crmApi.evaluateRules();
      setState(res.state);
      showNotice(
        res.triggeredSummaries.length > 0
          ? `Workflow engine: ${res.triggeredSummaries.join(' · ')}`
          : 'All enabled rules evaluated — no new escalations triggered.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDemo = async () => {
    const fresh = await crmApi.resetState();
    setState(fresh);
    setSelectedDealId(null);
    showNotice('Workspace data restored to initial enterprise dataset.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar (240px desktop) */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Meridian
          </span>
        </div>

        <nav aria-label="Primary workspace navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:border-slate-300 hover:text-slate-900 transition-colors"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Search & Copilot</span>
              </span>
              <kbd className="font-mono text-[10px] text-slate-400 shrink-0">⌘K</kbd>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <ContactAvatar
              name="Claire Vance"
              src="/src/assets/images/avatar_rep_claire_1796482951044.jpg"
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 truncate">Claire Vance</p>
              <p className="text-[11px] text-slate-500 truncate">Enterprise AE</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Demo Data
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                Meridian
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md ${
                      active
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span>Workspace</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-display font-semibold text-slate-900">
                {TAB_LABELS[activeTab]}
              </span>
              {selectedDeal && (
                <>
                  <span className="mx-2 text-slate-300">/</span>
                  <span className="text-slate-700">{selectedDeal.company}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:border-slate-300 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Copilot</span>
              <kbd className="font-mono text-[10px] text-slate-400">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setShowNewDealModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Opportunity
            </button>
          </div>
        </header>

        {/* Action Notification Banner */}
        {notice && (
          <div className="bg-slate-900 text-white text-xs px-6 py-2.5 flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-300 hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : loadError || !state ? (
            <div className="bg-white border border-red-200 rounded-lg p-8 text-center">
              <p className="text-sm font-medium text-red-800">
                {loadError ?? 'Failed to load workspace.'}
              </p>
              <button
                type="button"
                onClick={fetchState}
                className="mt-4 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  state={state}
                  onSelectDeal={(deal) => setSelectedDealId(deal.id)}
                  onToggleTask={handleToggleTask}
                  onCreateTask={handleCreateTask}
                  onRunSequences={handleRunSequences}
                  onEvaluateRules={handleEvaluateRules}
                  onNavigate={setActiveTab}
                  busyAction={busyAction}
                />
              )}

              {activeTab === 'pipeline' && (
                <PipelineView
                  state={state}
                  onSelectDeal={(deal) => setSelectedDealId(deal.id)}
                  onUpdateStage={async (dealId: string, stage: DealStage) => {
                    await handleUpdateDeal(dealId, { stage });
                  }}
                  onOpenNewDeal={() => setShowNewDealModal(true)}
                />
              )}

              {activeTab === 'contacts' && (
                <ContactsView
                  state={state}
                  onUpdateContact={async (id, patch) => {
                    const res = await crmApi.updateContact(id, patch);
                    setState(res.state);
                  }}
                  onCreateContact={async (payload) => {
                    const res = await crmApi.createContact(payload);
                    setState(res.state);
                    showNotice(`Added ${res.contact.name} to Contacts.`);
                  }}
                  onEnrollContact={async (sequenceId, contactId) => {
                    const res = await crmApi.enrollContact(sequenceId, contactId);
                    setState(res.state);
                    showNotice('Contact enrolled in outreach sequence.');
                  }}
                  onOpenEmailForContact={(contact) => setEmailModalContact(contact)}
                />
              )}

              {activeTab === 'sequences' && (
                <SequencesView
                  state={state}
                  onToggleSequence={async (id, active) => {
                    const res = await crmApi.toggleSequence(id, active);
                    setState(res.state);
                  }}
                  onCreateSequence={async (payload) => {
                    const res = await crmApi.createSequence(payload);
                    setState(res.state);
                    showNotice(`Created sequence "${res.sequence.name}".`);
                  }}
                  onEnrollContact={async (sequenceId, contactId) => {
                    const res = await crmApi.enrollContact(sequenceId, contactId);
                    setState(res.state);
                    showNotice('Contact enrolled in outreach sequence.');
                  }}
                  onRunDueSteps={handleRunSequences}
                  onToggleRule={async (id, enabled) => {
                    const res = await crmApi.toggleRule(id, enabled);
                    setState(res.state);
                  }}
                  onEvaluateRules={handleEvaluateRules}
                  onLogPersonalizedTouch={async (payload) => {
                    const res = await crmApi.createActivity({
                      ...payload,
                      type: 'email',
                      actor: 'Claire Vance (AI-Tailored)',
                    });
                    setState(res.state);
                    showNotice(`Sent & logged: ${payload.title}`);
                  }}
                  busyAction={busyAction}
                />
              )}

              {activeTab === 'calls' && (
                <CallIntelligenceView
                  state={state}
                  onSaveTranscript={async (payload) => {
                    const res = await crmApi.saveTranscript(payload);
                    setState(res.state);
                    showNotice(
                      payload.applyToDeal
                        ? 'Call transcript saved and MEDDIC qualification synced to deal.'
                        : 'Call transcript analysis saved.'
                    );
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Command Palette & Revenue Copilot */}
      {commandOpen && state && (
        <CommandPalette
          state={state}
          onClose={() => setCommandOpen(false)}
          onSelectDeal={(deal) => setSelectedDealId(deal.id)}
          onNavigate={setActiveTab}
          onOpenEmailForContact={(contact) => setEmailModalContact(contact)}
          onNewDeal={() => setShowNewDealModal(true)}
        />
      )}

      {/* Slide-over Deal Intelligence Drawer */}
      {selectedDeal && state && (
        <DealDrawer
          deal={selectedDeal}
          state={state}
          onClose={() => setSelectedDealId(null)}
          onUpdateDeal={handleUpdateDeal}
          onCreateActivity={async (payload) => {
            const res = await crmApi.createActivity(payload);
            setState(res.state);
            showNotice(`Logged: ${payload.title}`);
          }}
        />
      )}

      {/* New Opportunity Modal */}
      {showNewDealModal && state && (
        <NewDealModal
          contacts={state.contacts}
          onClose={() => setShowNewDealModal(false)}
          onCreate={handleCreateDeal}
        />
      )}

      {/* AI Email Composer Modal */}
      {emailModalContact && (
        <EmailModal
          contact={emailModalContact}
          onClose={() => setEmailModalContact(null)}
          onSendEmail={async (payload) => {
            const res = await crmApi.createActivity(payload);
            setState(res.state);
            showNotice(`Email logged for ${emailModalContact.name}.`);
          }}
        />
      )}
    </div>
  );
}
