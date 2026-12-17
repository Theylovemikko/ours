import 'server-only';
import * as webpush from 'web-push';

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'https://example.com',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
}

export type Target = { endpoint: string; p256dh: string; auth: string };
export type Payload = { title: string; body: string; url?: string; tag?: string };

/** Sends to every target; calls onGone for endpoints the push service says are dead. */
export async function sendPush(targets: Target[], payload: Payload, onGone: (endpoint: string) => Promise<unknown>) {
  configure();
  let sent = 0;
  await Promise.all(
    targets.map(async (t) => {
      try {
        await webpush.sendNotification(
          { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12, urgency: 'high' }
        );
        sent += 1;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await onGone(t.endpoint);
      }
    })
  );
  return sent;
}
