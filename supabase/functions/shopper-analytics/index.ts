import { createClient } from "npm:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const allowedEvents = new Set(["product_view", "add_to_basket", "remove_from_basket", "quantity_change", "substitution"]);
const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const reply = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
  if (!admin || !url || !anonKey) return reply(503, { error: "Analytics service is not configured." });

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return reply(401, { error: "Sign in is required." });

  const userClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return reply(401, { error: "Your session is invalid or expired." });

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("shopper_analytics_consent")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (profileError) return reply(500, { error: "Could not verify your privacy preference." });
  if (profile?.shopper_analytics_consent !== true) return reply(200, { accepted: false, reason: "consent_not_granted" });

  let input: Record<string, unknown>;
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return reply(400, { error: "Invalid event payload." });
    input = raw as Record<string, unknown>;
  } catch {
    return reply(400, { error: "Invalid JSON payload." });
  }

  const eventName = typeof input.event_name === "string" ? input.event_name : "";
  const retailerProductId = input.retailer_product_id;
  const storeId = input.store_id ?? null;
  const sessionId = uuid(input.session_id) ? input.session_id : crypto.randomUUID();
  if (!allowedEvents.has(eventName) || !uuid(retailerProductId) || (storeId !== null && !uuid(storeId))) {
    return reply(400, { error: "Unsupported event or invalid product/store reference." });
  }

  const { data: product, error: productError } = await admin
    .from("retailer_products")
    .select("id,retailer_id,is_published,is_active")
    .eq("id", retailerProductId)
    .maybeSingle();
  if (productError) return reply(500, { error: "Could not validate the product." });
  if (!product || !product.is_published || !product.is_active) return reply(404, { error: "The retailer listing is not currently published." });

  if (storeId) {
    const { data: price, error: priceError } = await admin
      .from("store_prices")
      .select("store_id")
      .eq("retailer_product_id", retailerProductId)
      .eq("store_id", storeId)
      .lte("valid_from", new Date().toISOString())
      .or("valid_until.is.null,valid_until.gt."+new Date().toISOString())
      .maybeSingle();
    if (priceError) return reply(500, { error: "Could not validate the store listing." });
    if (!price) return reply(400, { error: "This product is not listed at the selected store." });
  }

  const { error: insertError } = await admin.from("shopper_events").insert({
    retailer_id: product.retailer_id,
    store_id: storeId,
    session_id: sessionId,
    actor_user_id: auth.user.id,
    event_name: eventName,
    retailer_product_id: retailerProductId,
    consent_status: "granted",
    event_properties: {},
    occurred_at: new Date().toISOString(),
  });
  if (insertError) return reply(500, { error: "Could not record this analytics event." });
  return reply(202, { accepted: true });
});
