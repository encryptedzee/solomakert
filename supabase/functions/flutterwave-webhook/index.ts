import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const FLW_SECRET_KEY = Deno.env.get("FLW_SECRET_KEY") ?? "";
const FLW_SECRET_HASH = Deno.env.get("FLW_SECRET_HASH") ?? "";
const PAYMENTS_ENABLED = Deno.env.get("PAYMENTS_ENABLED") === "true";
const PAYMENT_PROVIDER = Deno.env.get("PAYMENT_PROVIDER") ?? "flutterwave";

const admin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  : null;

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function constantTimeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index];
  return difference === 0;
}

async function signRawBody(secret: string, rawBody: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  let binary = "";
  for (const byte of signed) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function recordWebhookEvent(
  providerEventId: string,
  eventType: string,
  paymentIntentId: string | null,
) {
  if (!admin) throw new Error("Payment service is not configured.");
  const { data: existing, error: existingError } = await admin
    .from("platform_payment_webhook_events")
    .select("id,processed_at")
    .eq("provider_code", "flutterwave")
    .eq("provider_event_id", providerEventId)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing?.processed_at) return { id: existing.id, alreadyProcessed: true };

  if (existing) return { id: existing.id, alreadyProcessed: false };

  const { data: inserted, error } = await admin
    .from("platform_payment_webhook_events")
    .insert({
      provider_code: "flutterwave",
      provider_event_id: providerEventId,
      event_type: eventType,
      payment_intent_id: paymentIntentId,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: duplicate, error: duplicateError } = await admin
        .from("platform_payment_webhook_events")
        .select("id,processed_at")
        .eq("provider_code", "flutterwave")
        .eq("provider_event_id", providerEventId)
        .single();
      if (duplicateError) throw duplicateError;
      return { id: duplicate.id, alreadyProcessed: Boolean(duplicate.processed_at) };
    }
    throw error;
  }
  return { id: inserted.id, alreadyProcessed: false };
}

async function setEventError(eventId: string, message: string) {
  if (!admin) return;
  await admin.from("platform_payment_webhook_events").update({
    processing_error: message.slice(0, 400),
  }).eq("id", eventId);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
  if (!admin) return reply(503, { error: "Payment webhook is not configured." });
  if (!PAYMENTS_ENABLED || PAYMENT_PROVIDER !== "flutterwave" || !FLW_SECRET_KEY || !FLW_SECRET_HASH) {
    return reply(503, { error: "Payment webhook is not activated." });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("flutterwave-signature") ?? "";
  if (!signature) return reply(401, { error: "Invalid payment signature." });

  try {
    const expectedSignature = await signRawBody(FLW_SECRET_HASH, rawBody);
    if (!constantTimeEqual(signature, expectedSignature)) {
      return reply(401, { error: "Invalid payment signature." });
    }

    let payload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return reply(400, { error: "Invalid webhook payload." });
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      return reply(400, { error: "Invalid webhook payload." });
    }

    const eventType = typeof payload.type === "string"
      ? payload.type
      : typeof payload.event === "string" ? payload.event : "unknown";
    const data = payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)
      ? payload.data as Record<string, unknown>
      : {};
    const transactionId = String(data.id ?? "");
    const providerEventId = String(payload.id ?? (transactionId + ":" + eventType));
    if (!providerEventId || providerEventId.length > 180) return reply(400, { error: "Invalid webhook event id." });

    const event = await recordWebhookEvent(providerEventId, eventType, null);
    if (event.alreadyProcessed) return reply(200, { received: true });

    if (eventType !== "charge.completed" || !/^[A-Za-z0-9_-]{1,80}$/.test(transactionId)) {
      if (admin) {
        await admin.from("platform_payment_webhook_events").update({
          processed_at: new Date().toISOString(),
        }).eq("id", event.id);
      }
      return reply(200, { received: true, ignored: true });
    }

    let verificationResponse: Response;
    try {
      verificationResponse = await fetch(
        "https://api.flutterwave.com/v3/transactions/" + encodeURIComponent(transactionId) + "/verify",
        {
          method: "GET",
          headers: { Authorization: "Bearer " + FLW_SECRET_KEY },
          signal: AbortSignal.timeout(12000),
        },
      );
    } catch {
      await setEventError(event.id, "Flutterwave transaction verification request failed.");
      return reply(500, { error: "Payment verification is temporarily unavailable." });
    }

    const verificationBody = await verificationResponse.json().catch(() => null);
    const verified = verificationBody?.data;
    if (!verificationResponse.ok || verificationBody?.status !== "success" || !verified) {
      await setEventError(event.id, "Flutterwave did not return a verified transaction.");
      return reply(500, { error: "Payment verification is temporarily unavailable." });
    }

    const txRef = typeof verified.tx_ref === "string" ? verified.tx_ref : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(txRef)) {
      await setEventError(event.id, "The verified transaction did not include a valid payment intent reference.");
      await admin.from("platform_payment_webhook_events").update({
        processed_at: new Date().toISOString(),
      }).eq("id", event.id);
      return reply(200, { received: true, reviewed: true });
    }

    const { data: intent, error: intentError } = await admin
      .from("platform_payment_intents")
      .select("id,checkout_session_id,provider_code,status,amount,currency_code,external_reference")
      .eq("id", txRef)
      .maybeSingle();
    if (intentError) throw intentError;
    if (!intent || intent.provider_code !== "flutterwave") {
      await setEventError(event.id, "The verified transaction did not match a known Flutterwave payment intent.");
      await admin.from("platform_payment_webhook_events").update({
        processed_at: new Date().toISOString(),
      }).eq("id", event.id);
      return reply(200, { received: true, reviewed: true });
    }

    await admin.from("platform_payment_webhook_events").update({
      payment_intent_id: intent.id,
    }).eq("id", event.id);

    if (intent.status === "captured") {
      const sameProviderTransaction = intent.external_reference === transactionId;
      if (sameProviderTransaction) {
        await admin.from("platform_payment_webhook_events").update({
          processed_at: new Date().toISOString(),
          processing_error: null,
        }).eq("id", event.id);
        return reply(200, { received: true, alreadyCaptured: true });
      }
      await setEventError(event.id, "A different provider transaction was received for an already-captured payment intent.");
      await admin.from("platform_payment_webhook_events").update({
        processed_at: new Date().toISOString(),
      }).eq("id", event.id);
      return reply(200, { received: true, reviewed: true });
    }

    const verifiedStatus = String(verified.status ?? "").toLowerCase();
    if (verifiedStatus !== "successful") {
      if (["failed", "cancelled", "canceled", "reversed"].includes(verifiedStatus)) {
        await admin.from("platform_payment_intents").update({
          status: "failed",
          failure_code: "PROVIDER_PAYMENT_FAILED",
          failure_message: "The payment provider reported that the payment did not succeed.",
          updated_at: new Date().toISOString(),
        }).eq("id", intent.id).neq("status", "captured");
      }
      await admin.from("platform_payment_webhook_events").update({
        processed_at: new Date().toISOString(),
      }).eq("id", event.id);
      return reply(200, { received: true });
    }

    const verifiedAmount = Number(verified.amount);
    const verifiedCurrency = String(verified.currency ?? "").toUpperCase();
    if (
      !Number.isFinite(verifiedAmount) ||
      Math.abs(verifiedAmount - Number(intent.amount)) > 0.01 ||
      verifiedCurrency !== intent.currency_code
    ) {
      if (intent.status !== "captured") {
        await admin.from("platform_payment_intents").update({
          status: "failed",
          failure_code: "VERIFIED_PAYMENT_MISMATCH",
          failure_message: "The provider-verified payment did not match the expected amount or currency.",
          updated_at: new Date().toISOString(),
        }).eq("id", intent.id);
      }
      await setEventError(event.id, "Verified payment amount, currency or state did not match the intent.");
      await admin.from("platform_payment_webhook_events").update({
        processed_at: new Date().toISOString(),
      }).eq("id", event.id);
      return reply(200, { received: true, reviewed: true });
    }

    const { error: confirmationError } = await admin.rpc("confirm_checkout_payment", {
      p_payment_intent_id: intent.id,
      p_provider_reference: transactionId,
      p_paid_amount: verifiedAmount,
    });
    if (confirmationError) {
      await setEventError(event.id, "The verified transaction could not yet be applied to the checkout.");
      return reply(500, { error: "The verified payment could not yet be applied." });
    }

    await admin.from("platform_payment_webhook_events").update({
      processed_at: new Date().toISOString(),
      processing_error: null,
    }).eq("id", event.id);
    return reply(200, { received: true, processed: true });
  } catch (error) {
    console.error("flutterwave-webhook failed", error instanceof Error ? error.message : "unknown error");
    return reply(500, { error: "Payment event processing failed." });
  }
});
