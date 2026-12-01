import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const FLW_SECRET_KEY = Deno.env.get("FLW_SECRET_KEY") ?? "";
const FLW_REDIRECT_URL = Deno.env.get("FLW_REDIRECT_URL") ?? "";
const PAYMENTS_ENABLED = Deno.env.get("PAYMENTS_ENABLED") === "true";
const PAYMENT_PROVIDER = Deno.env.get("PAYMENT_PROVIDER") ?? "flutterwave";

const admin = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  : null;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

function textValue(value: unknown, max = 180): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeTanzaniaPhone(value: string): string | null {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) digits = "255" + digits.slice(1);
  else if (digits.length === 9) digits = "255" + digits;
  return /^255\d{9}$/.test(digits) ? digits : null;
}

function greatestCommonDivisor(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

function safeName(user: { email?: string; user_metadata?: Record<string, unknown> }) {
  const metadata = user.user_metadata ?? {};
  const fullName = textValue(metadata.full_name ?? metadata.name, 100);
  return fullName || (user.email?.split("@")[0] ?? "Solo Basket customer");
}

async function existingPaymentIntent(
  checkoutSessionId: string,
  idempotencyKey: string,
) {
  if (!admin) throw new Error("Payment service is not configured.");
  const { data: byKey, error: keyError } = await admin
    .from("platform_payment_intents")
    .select("id,checkout_session_id,status,checkout_url,provider_code")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (keyError) throw keyError;
  if (byKey) {
    if (byKey.checkout_session_id !== checkoutSessionId || byKey.provider_code !== "flutterwave") {
      throw new Error("This payment request key has already been used.");
    }
    return byKey;
  }

  const { data: openIntent, error: openError } = await admin
    .from("platform_payment_intents")
    .select("id,checkout_session_id,status,checkout_url,provider_code")
    .eq("checkout_session_id", checkoutSessionId)
    .eq("provider_code", "flutterwave")
    .in("status", ["pending", "requires_action", "authorized"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openError) throw openError;
  return openIntent;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
  if (!admin || !SUPABASE_ANON_KEY) return reply(503, { error: "Payment service is not configured." });
  if (!PAYMENTS_ENABLED || PAYMENT_PROVIDER !== "flutterwave" || !FLW_SECRET_KEY || !FLW_REDIRECT_URL) {
    return reply(503, {
      code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
      error: "Secure payment collection is not activated yet. Your unpaid checkout is still saved.",
    });
  }
  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const token = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
    if (!token) return reply(401, { error: "Sign in is required." });

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: auth, error: authError } = await userClient.auth.getUser(token);
    if (authError || !auth.user) return reply(401, { error: "Your session is invalid or expired." });

    let input: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return reply(400, { error: "Invalid payment request." });
      }
      input = parsed as Record<string, unknown>;
    } catch {
      return reply(400, { error: "Invalid payment request." });
    }

    const checkoutSessionId = input.checkout_session_id;
    const requestKey = textValue(input.idempotency_key, 80);
    const requestedMethod = textValue(input.payment_method, 30);
    const rawPhone = textValue(input.phone_number, 40);
    if (!isUuid(checkoutSessionId) || !/^[A-Za-z0-9:_-]{16,80}$/.test(requestKey)) {
      return reply(400, { error: "A valid checkout and payment request key are required." });
    }
    if (!["mobile_money", "card"].includes(requestedMethod)) {
      return reply(400, { code: "PAYMENT_METHOD_NOT_SUPPORTED", error: "Choose card or Tanzania mobile money." });
    }
    const phone = rawPhone ? normalizeTanzaniaPhone(rawPhone) : null;
    if (requestedMethod === "mobile_money" && !phone) {
      return reply(400, { code: "PHONE_REQUIRED", error: "Enter a valid Tanzania mobile-money number." });
    }
    if (rawPhone && !phone) {
      return reply(400, { error: "Enter a valid Tanzania phone number, including its network prefix." });
    }
    if (!auth.user.email) return reply(400, { error: "A verified email address is required for this payment." });

    const { data: household, error: householdError } = await admin
      .from("households")
      .select("id")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (householdError) throw householdError;
    if (!household) return reply(403, { error: "Set up your household before paying." });

    const { data: checkout, error: checkoutError } = await admin
      .from("checkout_sessions")
      .select("id,checkout_code,household_id,status,currency_code,total_amount")
      .eq("id", checkoutSessionId)
      .eq("household_id", household.id)
      .maybeSingle();
    if (checkoutError) throw checkoutError;
    if (!checkout) return reply(404, { error: "The checkout could not be found." });
    if (checkout.currency_code !== "TZS") {
      return reply(400, { code: "CURRENCY_NOT_SUPPORTED", error: "The first payment adapter supports TZS checkouts only." });
    }
    if (checkout.status === "paid") return reply(409, { code: "CHECKOUT_ALREADY_PAID", error: "This checkout has already been paid." });

    const { data: orders, error: ordersError } = await admin
      .from("merchant_orders")
      .select("id,retailer_id,total_amount,currency_code,status,payment_status")
      .eq("checkout_session_id", checkout.id);
    if (ordersError) throw ordersError;
    if (!orders?.length) return reply(409, { error: "This checkout has no merchant orders." });
    if (orders.some(order =>
      order.currency_code !== "TZS" ||
      order.status !== "awaiting_payment" ||
      order.payment_status !== "awaiting_payment" ||
      Number(order.total_amount) <= 0
    )) {
      return reply(409, { code: "CHECKOUT_NOT_PAYABLE", error: "One or more merchant orders are no longer awaiting payment." });
    }

    const retailerIds = [...new Set(orders.map(order => order.retailer_id))];
    const { data: destinations, error: destinationsError } = await admin
      .from("merchant_payment_destinations")
      .select("retailer_id,provider_code,external_destination_token,currency_code,status")
      .in("retailer_id", retailerIds)
      .eq("provider_code", "flutterwave")
      .eq("currency_code", "TZS")
      .eq("status", "active")
      .not("verified_at", "is", null);
    if (destinationsError) throw destinationsError;

    const destinationByRetailer = new Map<string, string>();
    for (const destination of destinations ?? []) {
      if (destinationByRetailer.has(destination.retailer_id)) {
        return reply(409, { code: "AMBIGUOUS_MERCHANT_SETTLEMENT", error: "A merchant has more than one verified settlement destination. Support must review it before payment." });
      }
      destinationByRetailer.set(destination.retailer_id, destination.external_destination_token);
    }
    if (retailerIds.some(id => !destinationByRetailer.has(id))) {
      return reply(409, {
        code: "MERCHANT_SETTLEMENT_NOT_READY",
        error: "Every merchant in this basket must have a verified settlement destination before the shopper can pay.",
      });
    }

    const idempotencyKey = checkout.id + ":" + requestKey;
    const previous = await existingPaymentIntent(checkout.id, idempotencyKey);
    if (previous) {
      if (previous.status === "captured") {
        return reply(409, { code: "PAYMENT_ALREADY_CAPTURED", error: "This checkout has already been paid." });
      }
      if (previous.checkout_url) {
        return reply(200, {
          payment_intent_id: previous.id,
          payment_url: previous.checkout_url,
          status: previous.status,
          provider_code: "flutterwave",
          reused: true,
        });
      }
      return reply(409, {
        code: "PAYMENT_ATTEMPT_PENDING",
        error: "A payment attempt is already being resolved. Do not start another attempt yet.",
      });
    }

    const paymentAmount = Number(checkout.total_amount);
    const checkoutAmountCents = Math.round(paymentAmount * 100);
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0 || !Number.isSafeInteger(checkoutAmountCents) || checkoutAmountCents <= 0) {
      return reply(400, { error: "The checkout total is invalid." });
    }

    // Reconcile every child order to the parent checkout before creating a
    // provider intent. This catches stale or inconsistent order totals.
    const splitByDestination = new Map<string, number>();
    let merchantOrdersTotalCents = 0;
    for (const order of orders) {
      const destination = destinationByRetailer.get(order.retailer_id);
      const orderAmount = Number(order.total_amount);
      const orderAmountCents = Math.round(orderAmount * 100);
      if (!destination || !Number.isFinite(orderAmount) || !Number.isSafeInteger(orderAmountCents) || orderAmountCents <= 0) {
        return reply(409, {
          code: "INVALID_MERCHANT_SETTLEMENT_AMOUNT",
          error: "A merchant order has an invalid settlement amount. Support must review this checkout.",
        });
      }
      merchantOrdersTotalCents += orderAmountCents;
      splitByDestination.set(destination, (splitByDestination.get(destination) ?? 0) + orderAmountCents);
    }
    if (!Number.isSafeInteger(merchantOrdersTotalCents) || merchantOrdersTotalCents !== checkoutAmountCents) {
      return reply(409, {
        code: "CHECKOUT_TOTAL_MISMATCH",
        error: "The merchant order totals do not match the checkout total. Refresh the basket and try again.",
      });
    }

    // Flutterwave uses relative integer split ratios. Reduce the order-value
    // weights by their greatest common divisor to keep the ratios compact.
    const splitWeights = [...splitByDestination.entries()];
    const ratioDivisor = splitWeights.reduce((divisor, [, amount]) => greatestCommonDivisor(divisor, amount), 0);
    if (!splitWeights.length || ratioDivisor <= 0) {
      return reply(409, { code: "NO_MERCHANT_DESTINATIONS", error: "Merchant settlement destinations are not ready." });
    }
    const subaccounts = splitWeights.map(([id, amount]) => ({
      id,
      transaction_split_ratio: amount / ratioDivisor,
    }));
    if (subaccounts.some(item => !Number.isSafeInteger(item.transaction_split_ratio) || item.transaction_split_ratio <= 0)) {
      return reply(409, { code: "INVALID_SETTLEMENT_SPLIT", error: "The merchant settlement split could not be calculated safely." });
    }

    // Ratios are based on each merchant's gross child-order value. Flutterwave
    // distributes the net settlement after provider fees (and any configured
    // platform commission) using these relative weights; this is not a promise
    // that each merchant receives its exact gross order total.
    const settlementSplitSnapshot = {
      currency_code: "TZS",
      allocation_basis: "gross_merchant_order_value",
      provider_settlement_basis: "net_after_provider_fees",
      platform_commission: "not_configured",
      merchants: splitWeights.map(([destination, grossOrderAmountCents]) => ({
        retailer_ids: retailerIds.filter(retailerId => destinationByRetailer.get(retailerId) === destination),
        gross_order_amount_cents: grossOrderAmountCents,
        split_ratio: grossOrderAmountCents / ratioDivisor,
      })),
    };

    const { data: intent, error: insertError } = await admin
      .from("platform_payment_intents")
      .insert({
        checkout_session_id: checkout.id,
        provider_code: "flutterwave",
        payment_method: requestedMethod,
        status: "pending",
        currency_code: "TZS",
        amount: paymentAmount,
        idempotency_key: idempotencyKey,
      })
      .select("id")
      .single();
    if (insertError) {
      if (insertError.code === "23505") {
        const concurrent = await existingPaymentIntent(checkout.id, idempotencyKey);
        if (concurrent?.checkout_url) {
          return reply(200, {
            payment_intent_id: concurrent.id,
            payment_url: concurrent.checkout_url,
            status: concurrent.status,
            provider_code: "flutterwave",
            reused: true,
          });
        }
        return reply(409, { code: "PAYMENT_ATTEMPT_PENDING", error: "A payment attempt is already being created." });
      }
      throw insertError;
    }

    const { error: auditError } = await admin
      .from("payment_settlement_split_audits")
      .insert({
        payment_intent_id: intent.id,
        settlement_split_snapshot: settlementSplitSnapshot,
      });
    if (auditError) {
      await admin.from("platform_payment_intents").update({
        status: "failed",
        failure_code: "SETTLEMENT_AUDIT_FAILED",
        failure_message: "The merchant settlement split could not be recorded safely.",
        updated_at: new Date().toISOString(),
      }).eq("id", intent.id);
      return reply(503, {
        code: "SETTLEMENT_AUDIT_FAILED",
        error: "The merchant settlement details could not be recorded. No payment session was started.",
      });
    }


    const paymentOptions = requestedMethod === "mobile_money" ? "mobilemoneytanzania" : "card";
    const redirectUrl = new URL(FLW_REDIRECT_URL);
    redirectUrl.searchParams.set("solo_checkout_id", checkout.id);
    redirectUrl.searchParams.set("solo_payment_intent_id", intent.id);
    const providerPayload = {
      tx_ref: intent.id,
      amount: paymentAmount,
      currency: "TZS",
      redirect_url: redirectUrl.toString(),
      payment_options: paymentOptions,
      customer: {
        email: auth.user.email,
        name: safeName(auth.user),
        ...(phone ? { phone_number: phone } : {}),
      },
      customizations: {
        title: "Solo Basket",
        description: "Secure payment for checkout " + checkout.checkout_code,
      },
      subaccounts,
      meta: {
        checkout_session_id: checkout.id,
        payment_intent_id: intent.id,
        checkout_code: checkout.checkout_code,
      },
    };

    let providerResponse: Response;
    try {
      providerResponse = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + FLW_SECRET_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(providerPayload),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      await admin.from("platform_payment_intents").update({
        failure_code: "PROVIDER_RESPONSE_UNKNOWN",
        failure_message: "The payment provider response could not be confirmed. This intent is locked to prevent duplicate charges.",
      }).eq("id", intent.id);
      return reply(503, {
        code: "PROVIDER_RESPONSE_UNKNOWN",
        error: "The provider response is uncertain. Do not start another payment attempt; refresh your orders or contact support.",
      });
    }

    const providerBody = await providerResponse.json().catch(() => null);
    const paymentUrl = typeof providerBody?.data?.link === "string" ? providerBody.data.link : "";
    if (!providerResponse.ok || providerBody?.status !== "success" || !paymentUrl.startsWith("https://")) {
      await admin.from("platform_payment_intents").update({
        status: "failed",
        failure_code: "PROVIDER_CHECKOUT_REJECTED",
        failure_message: "The configured payment provider did not create a hosted checkout.",
      }).eq("id", intent.id);
      return reply(502, { code: "PROVIDER_CHECKOUT_REJECTED", error: "The payment provider could not create a secure checkout. No payment was confirmed." });
    }

    const { error: saveError } = await admin
      .from("platform_payment_intents")
      .update({
        status: "requires_action",
        external_reference: intent.id,
        checkout_url: paymentUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", intent.id);
    if (saveError) {
      // The link is already created remotely. Keep the intent pending so the
      // webhook can still verify and reconcile it using tx_ref = intent.id.
      console.error("Could not persist hosted checkout URL for payment intent", intent.id);
      return reply(503, {
        code: "PAYMENT_LINK_STORAGE_PENDING",
        error: "The provider created a payment session, but it could not be saved locally. Do not retry; support must reconcile this checkout.",
      });
    }

    return reply(200, {
      payment_intent_id: intent.id,
      payment_url: paymentUrl,
      provider_code: "flutterwave",
      status: "requires_action",
      reused: false,
    });
  } catch (error) {
    console.error("payment-initiate failed", error instanceof Error ? error.message : "unknown error");
    return reply(500, { error: "Could not start the secure payment session." });
  }
});
