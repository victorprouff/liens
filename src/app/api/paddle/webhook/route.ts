import { NextResponse } from "next/server";
import { applySubscriptionEvent, verifyPaddleSignature, type PaddleSubscription } from "@/lib/paddle";
import { sendMail, adminEmail } from "@/lib/mailer";

// Paddle notification destination: point it to https://<your-domain>/api/paddle/webhook
// and subscribe to the subscription.* events.
export async function POST(req: Request) {
  const rawBody = await req.text();
  if (!verifyPaddleSignature(rawBody, req.headers.get("paddle-signature"), process.env.PADDLE_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event_type?: string; occurred_at?: string; data?: unknown };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!event.event_type?.startsWith("subscription.") || !event.data) {
    // Other events (transactions, customers…) are not needed: acknowledge them.
    return NextResponse.json({ received: true });
  }

  const sub = event.data as PaddleSubscription;
  const userId = await applySubscriptionEvent(sub, new Date(event.occurred_at ?? Date.now()));

  if (!userId) {
    console.error(`[paddle] ${event.event_type}: no user for subscription ${sub.id}`);
  } else if (adminEmail && (event.event_type === "subscription.created" || event.event_type === "subscription.canceled")) {
    const created = event.event_type === "subscription.created";
    sendMail({
      to: adminEmail,
      subject: created ? "Nouvel abonnement Premium — liens.app" : "Abonnement Premium terminé — liens.app",
      text: `${created ? "Nouvel abonnement" : "Fin d'abonnement"} : utilisateur ${userId}, abonnement ${sub.id} (${sub.billing_cycle?.interval ?? "?"}).`,
    }).catch(() => {});
  }

  // Always 200 once the signature is valid, so Paddle doesn't retry forever.
  return NextResponse.json({ received: true });
}
