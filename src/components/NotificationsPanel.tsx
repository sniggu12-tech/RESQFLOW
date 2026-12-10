import React, { useState } from 'react';
import { Bell, Send, Check } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { createNotification, markNotificationRead } from '../lib/firestoreData.ts';
import type {
  NotificationChannel,
  NotificationRecord,
  NotificationSeverity,
  UserProfile,
} from '../types/resqflow.ts';

interface NotificationsPanelProps {
  profile: UserProfile;
  notifications: NotificationRecord[];
}

export function NotificationsPanel({ profile, notifications }: NotificationsPanelProps) {
  const [channelFilter, setChannelFilter] = useState<'all' | NotificationChannel>('all');
  const [channel, setChannel] = useState<NotificationChannel>('in_app');
  const [severity, setSeverity] = useState<NotificationSeverity>('info');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [relayNote, setRelayNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRelayNote(null);
    setSending(true);
    try {
      const resp = await authFetch('/api/notifications/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          channel,
          recipientEmail,
          recipientPhone,
          title,
          message,
        }),
      });
      const receipt = (await resp.json()) as { providerNote?: string; error?: string };
      if (!resp.ok) throw new Error(receipt.error || 'Dispatch failed.');

      await createNotification({
        recipientUid: profile.uid,
        channel,
        title,
        message,
        severity,
      });
      setTitle('');
      setMessage('');
      setRelayNote(receipt.providerNote || 'Alert logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send notification.');
    } finally {
      setSending(false);
    }
  };

  const filtered = notifications.filter((n) => channelFilter === 'all' || n.channel === channelFilter);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Send className="w-4 h-4 text-red-600" />
          <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
            Dispatch Alert (In-App / Email / SMS)
          </h3>
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {relayNote && (
          <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300">
            {relayNote}
          </div>
        )}

        <form onSubmit={handleSend} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as NotificationChannel)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="in_app">In-App Inbox</option>
              <option value="email">Email Advisory</option>
              <option value="sms">SMS Field Alert</option>
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as NotificationSeverity)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
              <option value="success">Success</option>
            </select>
          </div>

          {channel === 'email' && (
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="Recipient Email"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          )}
          {channel === 'sms' && (
            <input
              type="tel"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="Recipient Phone (+1...)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          )}

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Alert Headline"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Operational instructions or route warning..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 dark:bg-red-600 dark:hover:bg-red-700 text-white transition-colors"
          >
            {sending ? 'Dispatching...' : 'Send Notification'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Notification Log ({filtered.length})
            </h3>
          </div>
          <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'in_app', 'email', 'sms'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md uppercase transition-colors ${
                  channelFilter === ch
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {ch.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 mt-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No notifications in this channel.
            </p>
          ) : (
            filtered.map((n) => (
              <div key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="uppercase font-semibold">{n.channel.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{n.severity}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {n.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
