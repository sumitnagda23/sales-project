import { useState } from 'react';
import type { Contact, Deal, DealStage } from '../types/crm';

interface NewDealModalProps {
  contacts: Contact[];
  onClose: () => void;
  onCreate: (payload: Partial<Deal>) => Promise<void>;
}

const STAGES: DealStage[] = ['Discovery', 'Qualification', 'Proposal', 'Negotiation'];

export function NewDealModal({ contacts, onClose, onCreate }: NewDealModalProps) {
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [value, setValue] = useState('75000');
  const [stage, setStage] = useState<DealStage>('Discovery');
  const [primaryContactId, setPrimaryContactId] = useState(contacts[0]?.id ?? '');
  const [nextStep, setNextStep] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !company.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        company: company.trim(),
        value: Number(value) || 50000,
        stage,
        primaryContactId,
        nextStep: nextStep.trim() || 'Schedule initial executive discovery call',
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create new opportunity"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
      >
        <div>
          <h3 className="text-base font-display font-semibold text-slate-900">
            New Pipeline Opportunity
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Stage transitions automatically evaluate active workflow rules.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Opportunity Title
            </label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enterprise Telemetry Expansion"
              className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Account Name
              </label>
              <input
                required
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Solstice Energy"
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Annual Value (USD)
              </label>
              <input
                required
                type="number"
                min={1000}
                step={500}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono tabular-nums focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Initial Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as DealStage)}
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Primary Contact
              </label>
              <select
                value={primaryContactId}
                onChange={(e) => setPrimaryContactId(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
              >
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Committed Next Step
            </label>
            <input
              type="text"
              value={nextStep}
              onChange={(e) => setNextStep(e.target.value)}
              placeholder="Confirm technical stakeholder attendance"
              className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting ? 'Creating...' : 'Create Opportunity'}
          </button>
        </div>
      </form>
    </div>
  );
}
