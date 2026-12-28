const STRIPE_API_URL = "https://api.stripe.com/v1";

function getStripeSecretKey() {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    const error = new Error("Stripe is not configured.");
    error.status = 503;
    throw error;
  }
  return secretKey;
}

async function stripeRequest(
  path,
  { method = "GET", body, idempotencyKey } = {}
) {
  const secretKey = getStripeSecretKey();
  let response;

  try {
    response = await fetch(`${STRIPE_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    const error = new Error("Could not connect to Stripe.");
    error.status = 502;
    throw error;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    const error = new Error("Stripe returned an invalid response.");
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error("Stripe could not process the request.");
    error.status = 502;
    throw error;
  }

  return data;
}

export async function createStripeRefund({ paymentIntentId, idempotencyKey }) {
  const form = new URLSearchParams();
  form.set("payment_intent", paymentIntentId);
  return stripeRequest("/refunds", {
    method: "POST",
    body: form,
    idempotencyKey,
  });
}

export async function createStripeCheckoutSession({
  orderId,
  paymentId,
  listing,
  buyer,
  amountInMinorUnits,
  successUrl,
  cancelUrl,
}) {
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("payment_method_types[0]", "card");
  form.set("line_items[0][price_data][currency]", "bdt");
  form.set(
    "line_items[0][price_data][product_data][name]",
    String(listing.title || "Marketplace listing").slice(0, 200)
  );
  form.set("line_items[0][price_data][unit_amount]", String(amountInMinorUnits));
  form.set("line_items[0][quantity]", "1");
  if (typeof buyer.email === "string" && buyer.email.trim()) {
    form.set("customer_email", buyer.email.trim());
  }
  form.set("client_reference_id", orderId.toString());
  form.set("metadata[orderId]", orderId.toString());
  form.set("metadata[paymentId]", paymentId.toString());
  form.set("success_url", successUrl);
  form.set("cancel_url", cancelUrl);

  return stripeRequest("/checkout/sessions", { method: "POST", body: form });
}

export async function retrieveStripeCheckoutSession(sessionId) {
  const query = new URLSearchParams();
  query.append("expand[]", "payment_intent");
  return stripeRequest(
    `/checkout/sessions/${encodeURIComponent(sessionId)}?${query.toString()}`
  );
}
