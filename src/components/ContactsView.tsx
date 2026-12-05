import { Mail, Plus, Search, Sparkles, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { crmApi } from '../api/crmApi';
import type { Contact, CrmState, LeadTier } from '../types/crm';
import { ContactAvatar } from './ContactAvatar';

interface ContactsViewProps {
  state: CrmState;
  onUpdateContact: (id: string, patch: Partial<Contact>) => Promise<void>;
  onCreateContact: (payload: Partial<Contact>) => Promise<void>;
  onEnrollContact: (sequenceId: string, contactId: string) => Promise<void>;
  onOpenEmailForContact: (contact: Contact) => void;
}

export function ContactsView({
  state,
  onUpdateContact,
  onCreateContact,
  onEnrollContact,
  onOpenEmailForContact,
}: ContactsViewProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | LeadTier>('All');
  const [scoringId, setScoringId] = useState<string | null>(null);
  const [scoreFeedback, setScoreFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSignal, setNewSignal] = useState('');

  const [enrollTarget, setEnrollTarget] = useState<Contact | null>(null);
  const [selectedSeqId, setSelectedSeqId] = useState(state.sequences[0]?.id ?? '');

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.contacts.filter((c) => {
      if (tierFilter !== 'All' && c.fitTier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.intentSignal.toLowerCase().includes(q)
      );
    });
  }, [state.contacts, search, tierFilter]);

  const handleScoreLead = async (contact: Contact) => {
    setScoringId(contact.id);
    setErrorMsg(null);
    setScoreFeedback(null);
    try {
      const res = await crmApi.scoreLead(contact.id);
      await onUpdateContact(contact.id, {
        leadScore: res.leadScore,
        fitTier: res.fitTier,
        aiScoringRationale: res.rationale,
      });
      const recSeq = state.sequences.find((s) => s.id === res.recommendedSequenceId);
      setScoreFeedback(
        `${contact.name} scored ${res.leadScore}/100 (${res.fitTier}). ${res.rationale}${
          recSeq ? ` Recommended sequence: ${recSeq.name}.` : ''
        }`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lead scoring failed.');
    } finally {
      setScoringId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCompany.trim() || !newEmail.trim()) return;
    await onCreateContact({
      name: newName.trim(),
      title: newTitle.trim() || 'VP Operations',
      company: newCompany.trim(),
      email: newEmail.trim(),
      intentSignal: newSignal.trim() || 'Inbound product inquiry',
    });
    setNewName('');
    setNewTitle('');
    setNewCompany('');
    setNewEmail('');
    setNewSignal('');
    setShowAddModal(false);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollTarget || !selectedSeqId) return;
    setErrorMsg(null);
    try {
      await onEnrollContact(selectedSeqId, enrollTarget.id);
      setEnrollTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Enrollment failed.');
    }
  };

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
              placeholder="Search contacts, titles, or intent signals..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['All', 'High Fit', 'Medium Fit', 'Nurture'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  tierFilter === tier
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Contact
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {scoreFeedback && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-900">
          {scoreFeedback}
        </div>
      )}

      {/* Contacts Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="py-3 px-5">Contact</th>
              <th className="py-3 px-3">Account</th>
              <th className="py-3 px-3">Recent Intent Signal</th>
              <th className="py-3 px-3 text-right">Lead Score</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {filteredContacts.map((contact) => {
              const scoreColor =
                contact.leadScore >= 80
                  ? 'text-emerald-700'
                  : contact.leadScore >= 65
                    ? 'text-slate-900'
                    : 'text-amber-700';

              return (
                <tr key={contact.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <ContactAvatar
                        name={contact.name}
                        src={contact.avatarUrl}
                        size="md"
                      />
                      <div>
                        <p className="font-medium text-slate-900">{contact.name}</p>
                        <p className="text-xs text-slate-500">
                          {contact.title} · {contact.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                    {contact.company}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 max-w-xs">
                    <p className="truncate">{contact.intentSignal}</p>
                    {contact.aiScoringRationale && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {contact.aiScoringRationale}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${scoreColor}`}
                    >
                      {contact.leadScore}/100
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {contact.fitTier}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                    {contact.status}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={scoringId === contact.id}
                        onClick={() => handleScoreLead(contact)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 border border-blue-200 rounded hover:bg-blue-50 disabled:opacity-50"
                      >
                        <Sparkles className="w-3 h-3" />
                        {scoringId === contact.id ? 'Scoring...' : 'AI Score'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSeqId(state.sequences[0]?.id ?? '');
                          setEnrollTarget(contact);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-100"
                      >
                        <UserPlus className="w-3 h-3" />
                        Enroll
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEmailForContact(contact)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-100"
                      >
                        <Mail className="w-3 h-3" />
                        Email
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Contact Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add new contact"
        >
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-display font-semibold text-slate-900">
              Add Contact
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Full Name
                </label>
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Jordan Vance"
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="VP Operations"
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Company
                  </label>
                  <input
                    required
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="Apex Freight"
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Work Email
                </label>
                <input
                  required
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jordan@apexfreight.com"
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Buying Intent Signal
                </label>
                <input
                  type="text"
                  value={newSignal}
                  onChange={(e) => setNewSignal(e.target.value)}
                  placeholder="Requested enterprise API pricing guide"
                  className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Create Contact
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Enroll in Sequence Modal */}
      {enrollTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enroll contact in sequence"
        >
          <form
            onSubmit={handleEnrollSubmit}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <div>
              <h3 className="text-base font-display font-semibold text-slate-900">
                Enroll in Sales Sequence
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {enrollTarget.name} · {enrollTarget.company}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Select Sequence
              </label>
              <select
                value={selectedSeqId}
                onChange={(e) => setSelectedSeqId(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
              >
                {state.sequences.map((seq) => (
                  <option key={seq.id} value={seq.id}>
                    {seq.name} ({seq.steps.length} steps)
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEnrollTarget(null)}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Confirm Enrollment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
