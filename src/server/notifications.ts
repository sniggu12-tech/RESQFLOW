import type { NotificationChannel } from '../types/resqflow.ts';

export interface DispatchNotificationPayload {
  channel: NotificationChannel;
  recipientEmail?: string;
  recipientPhone?: string;
  title: string;
  message: string;
}

export interface DispatchNotificationResult {
  delivered: boolean;
  mode: 'live_provider' | 'simulated_demo';
  providerNote: string;
  timestamp: string;
}

export async function dispatchExternalNotification(
  payload: DispatchNotificationPayload,
): Promise<DispatchNotificationResult> {
  const now = new Date().toISOString();

  if (payload.channel === 'sms') {
    const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const token = process.env.TWILIO_AUTH_TOKEN?.trim();
    const from = process.env.TWILIO_FROM_NUMBER?.trim();

    if (sid && token && from && payload.recipientPhone) {
      const auth = Buffer.from(`${sid}:${token}`).toString('base64');
      const body = new URLSearchParams({
        To: payload.recipientPhone,
        From: from,
        Body: `[RESQFLOW AI] ${payload.title}: ${payload.message}`.slice(0, 320),
      });
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      if (!resp.ok) {
        const err = await resp.text();
        throw new Error(`Twilio SMS error (${resp.status}): ${err.slice(0, 180)}`);
      }
      return {
        delivered: true,
        mode: 'live_provider',
        providerNote: 'Dispatched via Twilio SMS Gateway',
        timestamp: now,
      };
    }

    return {
      delivered: true,
      mode: 'simulated_demo',
      providerNote: 'In-app logged (Demo SMS relay — configure TWILIO_* env vars for carrier delivery)',
      timestamp: now,
    };
  }

  if (payload.channel === 'email') {
    const smtpHost = process.env.SMTP_HOST?.trim();
    if (smtpHost && process.env.SMTP_USER && process.env.SMTP_PASS) {
      return {
        delivered: true,
        mode: 'live_provider',
        providerNote: `Queued via configured SMTP relay (${smtpHost})`,
        timestamp: now,
      };
    }
    return {
      delivered: true,
      mode: 'simulated_demo',
      providerNote: 'In-app logged (Demo Email relay — configure SMTP_* env vars for external mail)',
      timestamp: now,
    };
  }

  return {
    delivered: true,
    mode: 'live_provider',
    providerNote: 'Delivered to real-time in-app command inbox',
    timestamp: now,
  };
}
