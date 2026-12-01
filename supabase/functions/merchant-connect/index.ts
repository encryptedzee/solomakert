import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

type ApiKeyRow = {
  id: string;
  retailer_id: string;
  key_hash: string;
  key_prefix: string;
  label: string;
  scopes: string[];
  expires_at: string | null;
  revoked_at: string | null;
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const DEFAULT_SCOPES = [
  "catalog:write",
  "pricing:write",
  "inventory:write",
  "orders:read",
  "orders:write",
];

const admin: SupabaseClient | null =
  SUPABASE_URL && SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders,
  });
}

function textValue(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function bearer(req: Request): string {
  const header = req.headers.get("Authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function authenticateUser(req: Request) {
  if (!SUPABASE_URL || !ANON_KEY) throw new Error("User authentication is not configured.");
  const token = bearer(req);
  if (!token || token.startsWith("sbm_live_")) return null;
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

async function requireManagerRole(retailerId: string, userId: string) {
  if (!admin) throw new Error("Database connection is not configured.");
  const { data, error } = await admin
    .from("retailer_memberships")
    .select("role")
    .eq("retailer_id", retailerId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  const allowed = ["owner", "admin", "integration_manager"];
  return Boolean(data && allowed.includes(data.role));
}

async function authenticateApiKey(req: Request): Promise<ApiKeyRow | null> {
  if (!admin) throw new Error("Database connection is not configured.");
  const token = bearer(req);
  if (!token.startsWith("sbm_live_") || token.length < 30) return null;
  const hash = await sha256(token);
  const { data, error } = await admin
    .from("retailer_api_keys")
    .select("id,retailer_id,key_hash,key_prefix,label,scopes,expires_at,revoked_at")
    .eq("key_hash", hash)
    .is("revoked_at", null)
    .maybeSingle();
  if (error || !data) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) return null;
  return data as ApiKeyRow;
}

function hasScope(key: ApiKeyRow, scope: string) {
  return key.scopes.includes(scope);
}

async function verifyStore(retailerId: string, storeId: string) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!isUuid(storeId)) throw new Error("A valid store_id is required.");
  const { data, error } = await admin
    .from("stores")
    .select("id,retailer_id,currency_code,status")
    .eq("id", storeId)
    .eq("retailer_id", retailerId)
    .maybeSingle();
  if (error) throw error;
  if (!data || !["active", "draft"].includes(data.status)) {
    throw new Error("The selected store does not belong to this merchant or is unavailable.");
  }
  return data;
}

async function upsertCatalogProduct(key: ApiKeyRow, body: Record<string, unknown>) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!hasScope(key, "catalog:write")) throw new Error("This API key does not have catalog:write scope.");
  if (!hasScope(key, "pricing:write")) throw new Error("This API key does not have pricing:write scope.");
  if (!hasScope(key, "inventory:write")) throw new Error("This API key does not have inventory:write scope.");

  const storeId = textValue(body.store_id, 80);
  const sku = textValue(body.sku, 100);
  const name = textValue(body.name, 180);
  const unit = textValue(body.unit || "each", 40);
  const brand = textValue(body.brand, 120);
  const description = textValue(body.description, 1000);
  const gtin = textValue(body.gtin, 64);
  const price = Number(body.price);
  const packQuantity = Number(body.pack_quantity ?? 1);
  const quantityAvailable = body.quantity_available === undefined ? null : Number(body.quantity_available);
  const availability = textValue(body.availability || "unknown", 30);
  const listingType = textValue(body.listing_type || "product", 30);
  const categorySlug = textValue(body.category_slug, 120);
  const imageUrl = textValue(body.image_url, 1200);

  if (!sku || !name) throw new Error("Both sku and name are required.");
  if (!Number.isFinite(price) || price < 0) throw new Error("price must be a non-negative number.");
  if (!Number.isFinite(packQuantity) || packQuantity <= 0) throw new Error("pack_quantity must be greater than zero.");
  if (quantityAvailable !== null && (!Number.isFinite(quantityAvailable) || quantityAvailable < 0)) {
    throw new Error("quantity_available must be zero or greater.");
  }
  if (!["in_stock", "low_stock", "out_of_stock", "unknown"].includes(availability)) {
    throw new Error("availability must be in_stock, low_stock, out_of_stock or unknown.");
  }
  if (!["product", "prepared_meal", "grocery", "fashion_item", "digital_item", "service", "other"].includes(listingType)) {
    throw new Error("listing_type is not supported.");
  }
  if (imageUrl) {
    try {
      if (new URL(imageUrl).protocol !== "https:") throw new Error();
    } catch {
      throw new Error("image_url must be a valid HTTPS URL.");
    }
  }

  const store = await verifyStore(key.retailer_id, storeId);
  let categoryId: string | null = null;
  if (categorySlug) {
    const { data: category, error: categoryError } = await admin
      .from("product_categories")
      .select("id")
      .eq("slug", categorySlug)
      .eq("is_active", true)
      .maybeSingle();
    if (categoryError) throw categoryError;
    categoryId = category?.id ?? null;
  }

  const { data: existingListing, error: listingLookupError } = await admin
    .from("retailer_products")
    .select("id,product_id,is_published")
    .eq("retailer_id", key.retailer_id)
    .eq("retailer_sku", sku)
    .maybeSingle();
  if (listingLookupError) throw listingLookupError;

  let productId: string | null = existingListing?.product_id ?? null;
  if (!productId && gtin) {
    const { data: globalProduct, error: gtinError } = await admin
      .from("product_catalog")
      .select("id")
      .eq("gtin", gtin)
      .maybeSingle();
    if (gtinError) throw gtinError;
    productId = globalProduct?.id ?? null;
  }

  const catalogFields = {
    name,
    category_id: categoryId,
    brand: brand || null,
    description: description || null,
    gtin: gtin || null,
    base_unit: unit,
    is_active: true,
  };

  // product_catalog is shared across the marketplace. A merchant connector
  // may create a global record when no match exists, but must never overwrite
  // a shared record that another retailer may also reference. Merchant-owned
  // display names, images and attributes are stored on retailer_products.
  if (!productId) {
    const { data, error } = await admin.from("product_catalog").insert(catalogFields).select("id").single();
    if (error || !data) throw error ?? new Error("Could not create the global product record.");
    productId = data.id;
  }

  const imageUrls = imageUrl ? [imageUrl] : [];
  const listingFields = {
    retailer_id: key.retailer_id,
    product_id: productId,
    retailer_sku: sku,
    display_name: name,
    pack_quantity: packQuantity,
    pack_unit: unit,
    barcode: gtin || null,
    is_published: existingListing?.is_published ?? false,
    is_active: true,
    listing_type: listingType,
    attributes: {
      ...(typeof body.attributes === "object" && body.attributes !== null && !Array.isArray(body.attributes)
        ? body.attributes as Record<string, unknown>
        : {}),
      category_slug: categorySlug || null,
      connector: "merchant_api",
    },
    image_urls: imageUrls,
    metadata: { connector: "merchant_api", image_url: imageUrl || null },
    short_description: description || null,
  };

  let retailerProductId = existingListing?.id;
  if (retailerProductId) {
    const { error } = await admin.from("retailer_products").update(listingFields).eq("id", retailerProductId);
    if (error) throw error;
  } else {
    const { data, error } = await admin.from("retailer_products").insert(listingFields).select("id").single();
    if (error || !data) throw error ?? new Error("Could not create the merchant listing.");
    retailerProductId = data.id;
  }

  const priceStart = new Date(Date.now() + 5).toISOString();
  const { error: priceError } = await admin.from("store_prices").insert({
    retailer_id: key.retailer_id,
    store_id: storeId,
    retailer_product_id: retailerProductId,
    currency_code: store.currency_code,
    unit_price: price,
    valid_from: priceStart,
    source: "api_sync",
  });
  if (priceError) throw priceError;

  const { error: inventoryError } = await admin.from("inventory_snapshots").insert({
    retailer_id: key.retailer_id,
    store_id: storeId,
    retailer_product_id: retailerProductId,
    availability,
    quantity_available: quantityAvailable,
    observed_at: new Date().toISOString(),
    source: "api_sync",
  });
  if (inventoryError) throw inventoryError;

  await admin.from("retailer_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return {
    product_id: productId,
    retailer_product_id: retailerProductId,
    store_id: storeId,
    retailer_sku: sku,
    published: Boolean(existingListing?.is_published),
    price,
    currency: store.currency_code,
    availability,
  };
}

async function updatePrice(key: ApiKeyRow, body: Record<string, unknown>) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!hasScope(key, "pricing:write")) throw new Error("This API key does not have pricing:write scope.");
  const storeId = textValue(body.store_id, 80);
  const sku = textValue(body.sku, 100);
  const price = Number(body.price);
  if (!sku || !Number.isFinite(price) || price < 0) throw new Error("Provide a valid sku and non-negative price.");
  const store = await verifyStore(key.retailer_id, storeId);
  const { data: listing, error } = await admin
    .from("retailer_products")
    .select("id")
    .eq("retailer_id", key.retailer_id)
    .eq("retailer_sku", sku)
    .maybeSingle();
  if (error) throw error;
  if (!listing) throw new Error("This merchant SKU was not found.");
  const { error: priceError } = await admin.from("store_prices").insert({
    retailer_id: key.retailer_id,
    store_id: storeId,
    retailer_product_id: listing.id,
    currency_code: store.currency_code,
    unit_price: price,
    valid_from: new Date(Date.now() + 5).toISOString(),
    source: "api_sync",
  });
  if (priceError) throw priceError;
  await admin.from("retailer_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { retailer_sku: sku, store_id: storeId, unit_price: price, currency: store.currency_code };
}

async function updateInventory(key: ApiKeyRow, body: Record<string, unknown>) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!hasScope(key, "inventory:write")) throw new Error("This API key does not have inventory:write scope.");
  const storeId = textValue(body.store_id, 80);
  const sku = textValue(body.sku, 100);
  const availability = textValue(body.availability || "unknown", 30);
  const quantity = body.quantity_available === undefined ? null : Number(body.quantity_available);
  if (!sku || !["in_stock", "low_stock", "out_of_stock", "unknown"].includes(availability)) {
    throw new Error("Provide a valid sku and availability.");
  }
  if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
    throw new Error("quantity_available must be zero or greater.");
  }
  await verifyStore(key.retailer_id, storeId);
  const { data: listing, error } = await admin
    .from("retailer_products")
    .select("id")
    .eq("retailer_id", key.retailer_id)
    .eq("retailer_sku", sku)
    .maybeSingle();
  if (error) throw error;
  if (!listing) throw new Error("This merchant SKU was not found.");
  const { error: insertError } = await admin.from("inventory_snapshots").insert({
    retailer_id: key.retailer_id,
    store_id: storeId,
    retailer_product_id: listing.id,
    availability,
    quantity_available: quantity,
    observed_at: new Date().toISOString(),
    source: "api_sync",
  });
  if (insertError) throw insertError;
  await admin.from("retailer_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { retailer_sku: sku, store_id: storeId, availability, quantity_available: quantity };
}

async function listOrders(key: ApiKeyRow, body: Record<string, unknown>) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!hasScope(key, "orders:read")) throw new Error("This API key does not have orders:read scope.");
  let query = admin
    .from("merchant_orders")
    .select("id,order_code,store_id,fulfillment_type,status,payment_status,currency_code,subtotal,delivery_fee,total_amount,delivery_address,customer_note,created_at")
    .eq("retailer_id", key.retailer_id)
    .order("created_at", { ascending: false })
    .limit(100);
  const status = textValue(body.status, 40);
  if (status) query = query.eq("status", status);
  const { data: orders, error } = await query;
  if (error) throw error;
  const ids = (orders ?? []).map(order => order.id);
  if (!ids.length) return { orders: [] };
  const { data: items, error: itemsError } = await admin
    .from("merchant_order_items")
    .select("order_id,product_name_snapshot,quantity,unit,unit_price,line_total")
    .in("order_id", ids);
  if (itemsError) throw itemsError;
  const itemsByOrder = new Map<string, unknown[]>();
  for (const item of items ?? []) {
    itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) ?? []), item]);
  }
  await admin.from("retailer_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return {
    orders: (orders ?? []).map(order => ({
      ...order,
      items: itemsByOrder.get(order.id) ?? [],
    })),
  };
}

async function updateOrderStatus(key: ApiKeyRow, body: Record<string, unknown>) {
  if (!admin) throw new Error("Database connection is not configured.");
  if (!hasScope(key, "orders:write")) throw new Error("This API key does not have orders:write scope.");
  const orderId = textValue(body.order_id, 80);
  const nextStatus = textValue(body.next_status, 40);
  const note = textValue(body.note, 500);
  if (!isUuid(orderId) || !nextStatus) throw new Error("A valid order_id and next_status are required.");
  const { data, error } = await admin.rpc("transition_merchant_order_from_api", {
    p_api_key_hash: key.key_hash,
    p_order_id: orderId,
    p_next_status: nextStatus,
    p_note: note || undefined,
  });
  if (error) throw error;
  await admin.from("retailer_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { order_id: orderId, status: data };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed. Use POST." });
  if (!admin || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return jsonResponse(500, { error: "Merchant connection service is not configured." });
  }

  const length = Number(req.headers.get("Content-Length") ?? 0);
  if (length > 1_000_000) return jsonResponse(413, { error: "Request body is too large." });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return jsonResponse(400, { error: "Expected a JSON object." });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON request body." });
  }

  const action = textValue(body.action, 50);

  try {
    if (["create_api_key", "list_api_keys", "revoke_api_key"].includes(action)) {
      const user = await authenticateUser(req);
      if (!user) return jsonResponse(401, { error: "A valid Solo Basket user session is required for API key management." });
      const retailerId = textValue(body.retailer_id, 80);
      if (!isUuid(retailerId)) return jsonResponse(400, { error: "A valid retailer_id is required." });
      if (!await requireManagerRole(retailerId, user.id)) {
        return jsonResponse(403, { error: "Only the business owner, administrator or integration manager can manage API keys." });
      }

      if (action === "create_api_key") {
        const label = textValue(body.label, 80);
        if (label.length < 2) return jsonResponse(400, { error: "Give this API key a descriptive label." });
        const random = crypto.getRandomValues(new Uint8Array(32));
        const token = "sbm_live_" + base64Url(random);
        const hash = await sha256(token);
        const expiryDays = Number(body.expiry_days ?? 180);
        if (!Number.isInteger(expiryDays) || expiryDays < 1 || expiryDays > 365) {
          return jsonResponse(400, { error: "API key expiry must be between 1 and 365 days." });
        }
        const expiresAt = new Date(Date.now() + expiryDays * 86400000).toISOString();
        const { data, error } = await admin.from("retailer_api_keys").insert({
          retailer_id: retailerId,
          created_by: user.id,
          label,
          key_prefix: token.slice(0, 18),
          key_hash: hash,
          scopes: DEFAULT_SCOPES,
          expires_at: expiresAt,
        }).select("id,key_prefix,label,scopes,created_at,expires_at").single();
        if (error || !data) throw error ?? new Error("The API key could not be created.");
        return jsonResponse(200, {
          api_key: token,
          key: data,
          warning: "Copy this key now. It cannot be displayed again because only its hash is stored.",
        });
      }

      if (action === "list_api_keys") {
        const { data, error } = await admin
          .from("retailer_api_keys")
          .select("id,key_prefix,label,scopes,created_at,last_used_at,expires_at,revoked_at")
          .eq("retailer_id", retailerId)
          .order("created_at", { ascending: false });
        if (error) throw error;
        return jsonResponse(200, { keys: data ?? [] });
      }

      const keyId = textValue(body.key_id, 80);
      if (!isUuid(keyId)) return jsonResponse(400, { error: "A valid key_id is required." });
      const { data, error } = await admin
        .from("retailer_api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", keyId)
        .eq("retailer_id", retailerId)
        .is("revoked_at", null)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse(404, { error: "An active API key with that ID was not found." });
      return jsonResponse(200, { revoked: true });
    }

    const key = await authenticateApiKey(req);
    if (!key) return jsonResponse(401, { error: "A valid, active Solo Basket merchant API key is required." });

    let result: Record<string, unknown>;
    switch (action) {
      case "catalog_upsert":
        result = await upsertCatalogProduct(key, body);
        break;
      case "price_upsert":
        result = await updatePrice(key, body);
        break;
      case "inventory_upsert":
        result = await updateInventory(key, body);
        break;
      case "orders_list":
        result = await listOrders(key, body);
        break;
      case "order_status_update":
        result = await updateOrderStatus(key, body);
        break;
      default:
        return jsonResponse(400, {
          error: "Unsupported action.",
          supported_actions: ["catalog_upsert", "price_upsert", "inventory_upsert", "orders_list", "order_status_update"],
        });
    }
    return jsonResponse(200, { success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Merchant connection request failed.";
    return jsonResponse(400, { error: message });
  }
});
