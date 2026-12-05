import { Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { crmApi } from '../api/crmApi';
import type { Contact } from '../types/crm';

interface EmailModalProps {
  contact: Contact;
  onClose: () => void;
  onSendEmail: (payload: {
    contactId: string;
    type: 'email';
    title: string;
    description: string;
  }) => Promise<void>;
}

export function EmailModal({ contact, onClose, onSendEmail }: EmailModalProps) {
  const [tone, setTone] = useState('Executive Brief');
  const [objective, setObjective] = useState(
    `Follow up regarding ${contact.intentSignal}`
  );
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rationale, setRationale] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await crmApi.draftEmail({
        contactId: contact.id,
        tone,
        objective,
      });
      setSubject(res.subject);
      setBody(res.body);
      setRationale(res.rationale);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Draft generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    await onSendEmail({
      contactId: contact.id,
      type: 'email',
      title: `Sent email: ${subject.trim()}`,
      description: body.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Compose email to ${contact.name}`}
    >
      <form
        onSubmit={handleSend}
        className="bg-white border border-slate-200 rounded-lg w-full max-w-xl p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-display font-semibold text-slate-900">
              AI Outreach Composer
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              To: {contact.name} ({contact.title}, {contact.company}) · {contact.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tone
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-600"
            >
              <option>Executive Brief</option>
              <option>Consultative</option>
              <option>Direct Check-in</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Objective
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="flex-1 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerate}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loading ? 'Drafting...' : 'Draft with AI'}
              </button>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {rationale && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            {rationale}
          </p>
        )}

        <div className="space-y-3">
          <input
            required
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject..."
            className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
          />
          <textarea
            required
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Generate an AI draft above or write your message..."
            className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm leading-relaxed focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!subject.trim() || !body.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Log & Send
          </button>
        </div>
      </form>
    </div>
  );
}
