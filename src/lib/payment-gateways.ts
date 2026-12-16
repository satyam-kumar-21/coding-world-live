import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  AdminError,
  getOrderByProviderId,
  getOrderById,
  getOrderForLearner,
  markOrderPaid,
  setOrderFailed,
  setOrderProviderDetails,
  type OrderDocument,
  type PaymentProvider,
} from "@/lib/admin";
import {
  getActiveProviderCredentials,
  getProviderCredentials,
  type GatewayCredentials,
  type PaymentMode,
} from "@/lib/payment-settings";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function providerJson(
  url: string,
  init: RequestInit,
  providerName: string,
): Promise<JsonRecord> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store" });
  } catch (error) {
    console.error(
      `${providerName} API request failed:`,
      error instanceof Error ? error.name : "UnknownError",
    );
    throw new AdminError(`${providerName} could not be reached.`, 502);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AdminError(`${providerName} returned an invalid response.`, 502);
  }
  if (!response.ok) {
    console.error(`${providerName} API returned status ${response.status}.`);
    throw new AdminError(
      `${providerName} rejected the payment request (${response.status}).`,
      502,
    );
  }
  if (!isRecord(body)) {
    throw new AdminError(`${providerName} returned an invalid response.`, 502);
  }
  return body;
}

function basicAuth(username: string, password: string) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

function minorToMajor(amount: number) {
  return (amount / 100).toFixed(2);
}

function getPaypalBaseUrl(mode: PaymentMode) {
  return mode === "test"
    ? "https://api-m.sandbox.paypal.com"
    : "https://api-m.paypal.com";
}

async function getPaypalAccessToken(
  mode: PaymentMode,
  credentials: GatewayCredentials,
) {
  const body = await providerJson(
    `${getPaypalBaseUrl(mode)}/v1/oauth2/token`,
    {
      method: "POST",
      headers: {
        Authorization: basicAuth(
          credentials.clientId,
          credentials.clientSecret,
        ),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    },
    "PayPal",
  );
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new AdminError("PayPal did not return an access token.", 502);
  }
  return body.access_token;
}

export async function createGatewayCheckout(order: OrderDocument, origin: string) {
  const active = await getActiveProviderCredentials();
  if (order.provider !== active.provider) {
    await setOrderFailed(order._id.toHexString());
    throw new AdminError("Payment provider changed. Please start checkout again.", 409);
  }
  const localOrderId = order._id.toHexString();

  try {
    if (active.provider === "razorpay") {
      const body = await providerJson(
        "https://api.razorpay.com/v1/orders",
        {
          method: "POST",
          headers: {
            Authorization: basicAuth(
              active.credentials.keyId,
              active.credentials.keySecret,
            ),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: order.amount,
            currency: order.currency,
            receipt: localOrderId,
          }),
        },
        "Razorpay",
      );
      if (typeof body.id !== "string" || !body.id) {
        throw new AdminError("Razorpay did not return an order ID.", 502);
      }
      await setOrderProviderDetails(localOrderId, body.id);
      return {
        provider: "razorpay" as const,
        orderId: localOrderId,
        providerOrderId: body.id,
        keyId: active.credentials.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Coding World",
        description: order.courseTitle,
      };
    }

    if (active.provider === "stripe") {
      const form = new URLSearchParams({
        mode: "payment",
        success_url: `${origin}/checkout/complete?provider=stripe&orderId=${encodeURIComponent(localOrderId)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout/cancel?orderId=${encodeURIComponent(localOrderId)}`,
        client_reference_id: localOrderId,
        customer_email: order.userEmail,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": order.currency.toLowerCase(),
        "line_items[0][price_data][unit_amount]": String(order.amount),
        "line_items[0][price_data][product_data][name]": order.courseTitle,
        "metadata[local_order_id]": localOrderId,
      });
      const body = await providerJson(
        "https://api.stripe.com/v1/checkout/sessions",
        {
          method: "POST",
          headers: {
            Authorization: basicAuth(active.credentials.secretKey, ""),
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form,
        },
        "Stripe",
      );
      if (typeof body.id !== "string" || typeof body.url !== "string") {
        throw new AdminError("Stripe did not return a checkout URL.", 502);
      }
      await setOrderProviderDetails(localOrderId, body.id, body.url);
      return {
        provider: "stripe" as const,
        orderId: localOrderId,
        checkoutUrl: body.url,
      };
    }

    const accessToken = await getPaypalAccessToken(active.mode, active.credentials);
    const body = await providerJson(
      `${getPaypalBaseUrl(active.mode)}/v2/checkout/orders`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: localOrderId,
              custom_id: localOrderId,
              amount: {
                currency_code: order.currency,
                value: minorToMajor(order.amount),
              },
              description: order.courseTitle.slice(0, 127),
            },
          ],
          application_context: {
            brand_name: "Coding World",
            user_action: "PAY_NOW",
            return_url: `${origin}/checkout/complete?provider=paypal&orderId=${encodeURIComponent(localOrderId)}`,
            cancel_url: `${origin}/checkout/cancel?orderId=${encodeURIComponent(localOrderId)}`,
          },
        }),
      },
      "PayPal",
    );
    const links = Array.isArray(body.links) ? body.links : [];
    const approve = links.find(
      (link) => isRecord(link) && link.rel === "approve" && typeof link.href === "string",
    );
    if (
      typeof body.id !== "string" ||
      !body.id ||
      !isRecord(approve) ||
      typeof approve.href !== "string"
    ) {
      throw new AdminError("PayPal did not return an approval link.", 502);
    }
    await setOrderProviderDetails(localOrderId, body.id, approve.href);
    return {
      provider: "paypal" as const,
      orderId: localOrderId,
      providerOrderId: body.id,
      checkoutUrl: approve.href,
    };
  } catch (error) {
    await setOrderFailed(localOrderId);
    throw error;
  }
}

function hmacHex(secret: string, value: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function safeHexEqual(expected: string, actual: string) {
  if (!/^[\da-f]{64}$/i.test(expected) || !/^[\da-f]{64}$/i.test(actual)) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

export async function verifyRazorpayCheckout(
  orderId: string,
  paymentId: string,
  signature: string,
  userEmail: string,
) {
  const order = await getOrderForLearner(orderId, userEmail);
  if (
    !order ||
    order.provider !== "razorpay" ||
    !order.providerOrderId ||
    !/^[\da-zA-Z_-]{8,100}$/.test(paymentId)
  ) {
    throw new AdminError("The payment could not be matched to your order.", 400);
  }
  const { credentials } = await getProviderCredentials("razorpay");
  if (
    !safeHexEqual(
      hmacHex(
        credentials.keySecret,
        `${order.providerOrderId}|${paymentId}`,
      ),
      signature,
    )
  ) {
    throw new AdminError("The payment signature is invalid.", 400);
  }

  const payment = await providerJson(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: basicAuth(credentials.keyId, credentials.keySecret),
      },
    },
    "Razorpay",
  );
  if (
    payment.status !== "captured" ||
    payment.order_id !== order.providerOrderId ||
    payment.amount !== order.amount ||
    payment.currency !== order.currency
  ) {
    throw new AdminError("Razorpay has not confirmed this payment.", 409);
  }
  await markOrderPaid(orderId, "razorpay", paymentId);
}

export async function confirmStripeCheckout(
  orderId: string,
  sessionId: string,
  userEmail: string,
) {
  const order = await getOrderForLearner(orderId, userEmail);
  if (
    !order ||
    order.provider !== "stripe" ||
    order.providerOrderId !== sessionId
  ) {
    throw new AdminError("The Stripe checkout does not match your order.", 400);
  }
  const { credentials } = await getProviderCredentials("stripe");
  const session = await providerJson(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: basicAuth(credentials.secretKey, "") },
    },
    "Stripe",
  );
  const metadata = isRecord(session.metadata) ? session.metadata : {};
  if (
    session.payment_status !== "paid" ||
    metadata.local_order_id !== orderId ||
    session.amount_total !== order.amount ||
    session.currency !== order.currency.toLowerCase()
  ) {
    throw new AdminError("Stripe has not confirmed this payment.", 409);
  }
  await markOrderPaid(orderId, "stripe", String(session.payment_intent ?? session.id));
}

export async function capturePaypalCheckout(
  orderId: string,
  paypalOrderId: string,
  userEmail: string,
) {
  const order = await getOrderForLearner(orderId, userEmail);
  if (
    !order ||
    order.provider !== "paypal" ||
    order.providerOrderId !== paypalOrderId
  ) {
    throw new AdminError("The PayPal checkout does not match your order.", 400);
  }
  if (order.status === "paid") return;
  const { mode, credentials } = await getProviderCredentials("paypal");
  const accessToken = await getPaypalAccessToken(mode, credentials);
  const capture = await providerJson(
    `${getPaypalBaseUrl(mode)}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": order._id.toHexString(),
      },
      body: "{}",
    },
    "PayPal",
  );
  const units = Array.isArray(capture.purchase_units) ? capture.purchase_units : [];
  const firstUnit = units.find(isRecord);
  const captures =
    isRecord(firstUnit) && isRecord(firstUnit.payments) &&
    Array.isArray(firstUnit.payments.captures)
      ? firstUnit.payments.captures
      : [];
  const completedCapture = captures.find(
    (item) => isRecord(item) && item.status === "COMPLETED" && typeof item.id === "string",
  );
  const amount =
    isRecord(completedCapture) && isRecord(completedCapture.amount)
      ? completedCapture.amount
      : null;
  if (
    capture.status !== "COMPLETED" ||
    !isRecord(completedCapture) ||
    typeof completedCapture.id !== "string" ||
    !amount ||
    amount.currency_code !== order.currency ||
    Math.round(Number(amount.value) * 100) !== order.amount
  ) {
    throw new AdminError("PayPal has not confirmed this payment.", 409);
  }
  await markOrderPaid(orderId, "paypal", completedCapture.id);
}

export async function processRazorpayWebhook(
  rawBody: string,
  signature: string | null,
) {
  const { credentials } = await getProviderCredentials("razorpay");
  if (
    !signature ||
    !safeHexEqual(hmacHex(credentials.webhookSecret, rawBody), signature)
  ) {
    throw new AdminError("Invalid Razorpay webhook signature.", 400);
  }
  const event: unknown = JSON.parse(rawBody);
  if (!isRecord(event) || event.event !== "payment.captured") return;
  const payload = isRecord(event.payload) ? event.payload : {};
  const paymentContainer = isRecord(payload.payment) ? payload.payment : {};
  const payment = isRecord(paymentContainer.entity) ? paymentContainer.entity : {};
  if (
    typeof payment.order_id !== "string" ||
    typeof payment.id !== "string"
  ) {
    throw new AdminError("Razorpay webhook payload is incomplete.", 400);
  }
  const order = await getOrderByProviderId("razorpay", payment.order_id);
  if (
    !order ||
    payment.amount !== order.amount ||
    payment.currency !== order.currency
  ) {
    throw new AdminError("Razorpay webhook does not match an order.", 400);
  }
  await markOrderPaid(order._id.toHexString(), "razorpay", payment.id);
}

function verifyStripeWebhookSignature(
  payload: string,
  header: string | null,
  secret: string,
) {
  if (!header) return false;
  const entries = header.split(",").map((part) => part.split("=", 2));
  const timestamp = entries.find(([key]) => key === "t")?.[1];
  const signatures = entries
    .filter(([key]) => key === "v1")
    .map(([, value]) => value);
  if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
    return false;
  }
  const expected = hmacHex(secret, `${timestamp}.${payload}`);
  return signatures.some((signature) => safeHexEqual(expected, signature));
}

export async function processStripeWebhook(
  rawBody: string,
  signature: string | null,
) {
  const { credentials } = await getProviderCredentials("stripe");
  if (!verifyStripeWebhookSignature(rawBody, signature, credentials.webhookSecret)) {
    throw new AdminError("Invalid Stripe webhook signature.", 400);
  }
  const event: unknown = JSON.parse(rawBody);
  if (
    !isRecord(event) ||
    (event.type !== "checkout.session.completed" &&
      event.type !== "checkout.session.async_payment_succeeded")
  ) return;
  const data = isRecord(event.data) ? event.data : {};
  const session = isRecord(data.object) ? data.object : {};
  const metadata = isRecord(session.metadata) ? session.metadata : {};
  if (
    session.payment_status !== "paid" ||
    typeof metadata.local_order_id !== "string" ||
    typeof session.id !== "string"
  ) {
    return;
  }
  const order = await getOrderById(metadata.local_order_id);
  if (
    !order ||
    order.provider !== "stripe" ||
    order.providerOrderId !== session.id ||
    session.amount_total !== order.amount ||
    session.currency !== order.currency.toLowerCase()
  ) {
    throw new AdminError("Stripe webhook does not match an order.", 400);
  }
  await markOrderPaid(
    metadata.local_order_id,
    "stripe",
    String(session.payment_intent ?? session.id),
  );
}

export async function processPaypalWebhook(
  rawBody: string,
  headers: Headers,
) {
  const { mode, credentials } = await getProviderCredentials("paypal");
  const event: unknown = JSON.parse(rawBody);
  if (!isRecord(event)) throw new AdminError("Invalid PayPal webhook payload.", 400);
  const accessToken = await getPaypalAccessToken(mode, credentials);
  const verification = await providerJson(
    `${getPaypalBaseUrl(mode)}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: headers.get("paypal-auth-algo"),
        cert_url: headers.get("paypal-cert-url"),
        transmission_id: headers.get("paypal-transmission-id"),
        transmission_sig: headers.get("paypal-transmission-sig"),
        transmission_time: headers.get("paypal-transmission-time"),
        webhook_id: credentials.webhookId,
        webhook_event: event,
      }),
    },
    "PayPal",
  );
  if (verification.verification_status !== "SUCCESS") {
    throw new AdminError("Invalid PayPal webhook signature.", 400);
  }
  if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") return;
  const resource = isRecord(event.resource) ? event.resource : {};
  if (typeof resource.custom_id !== "string" || typeof resource.id !== "string") {
    return;
  }
  const order = await getOrderById(resource.custom_id);
  const amount = isRecord(resource.amount) ? resource.amount : {};
  if (
    !order ||
    order.provider !== "paypal" ||
    amount.currency_code !== order.currency ||
    Math.round(Number(amount.value) * 100) !== order.amount
  ) {
    throw new AdminError("PayPal webhook does not match an order.", 400);
  }
  await markOrderPaid(resource.custom_id, "paypal", resource.id);
}

export function isPaymentProvider(value: unknown): value is PaymentProvider {
  return value === "razorpay" || value === "stripe" || value === "paypal";
}
