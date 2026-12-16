"use client";

import { CircleCheck, CircleX, LoaderCircle, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type CheckoutOrder = {
  id: string;
  courseTitle: string;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded";
};

async function requestJson<T>(response: Response): Promise<T> {
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "The request could not be completed.";
    throw new Error(message);
  }
  return body as T;
}

function formatAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency}`;
  }
}

export function CheckoutComplete({
  orderId,
  provider,
  sessionId,
  paypalOrderId,
}: {
  orderId: string;
  provider: string;
  sessionId: string;
  paypalOrderId: string;
}) {
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function confirm() {
      try {
        if (!orderId) throw new Error("The checkout return link is incomplete.");
        if (provider === "stripe" || sessionId) {
          if (!sessionId) throw new Error("Stripe did not return a checkout session.");
          await requestJson(await fetch("/api/payments/stripe/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, sessionId }),
          }));
        } else if (provider === "paypal" || paypalOrderId) {
          if (!paypalOrderId) throw new Error("PayPal did not return an order reference.");
          await requestJson(await fetch("/api/payments/paypal/capture", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, paypalOrderId }),
          }));
        }
        const result = await requestJson<{ order: CheckoutOrder }>(
          await fetch(`/api/learner/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" }),
        );
        if (active) setOrder(result.order);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not confirm payment.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void confirm();
    return () => {
      active = false;
    };
  }, [orderId, paypalOrderId, provider, sessionId]);

  return (
    <section className="checkout-status-page">
      <div className="checkout-status-card">
        {loading ? <LoaderCircle className="checkout-status-icon is-loading" size={38} /> : order?.status === "paid" ? <CircleCheck className="checkout-status-icon is-success" size={38} /> : <CircleX className="checkout-status-icon is-error" size={38} />}
        <span className="eyebrow">{loading ? "VERIFYING PAYMENT" : order?.status === "paid" ? "ENROLLMENT CONFIRMED" : "PAYMENT STATUS"}</span>
        <h1>{loading ? "Confirming your checkout…" : order?.status === "paid" ? "You’re enrolled." : "We couldn’t confirm this payment."}</h1>
        {order?.status === "paid" ? <p>{order.courseTitle} · {formatAmount(order.amount, order.currency)}</p> : error ? <p role="alert">{error}</p> : !loading && <p>Your order is {order?.status ?? "still processing"}. You can check your learning library for updates.</p>}
        {!loading && order?.status === "paid" ? <Link className="button" href="/my-learning">Go to my learning <LockKeyhole size={15} /></Link> : !loading && <Link className="button button-secondary" href="/courses">Return to courses</Link>}
      </div>
    </section>
  );
}

export function CheckoutCancelled({ orderId }: { orderId: string }) {
  const [message, setMessage] = useState(
    orderId
      ? "Updating checkout status…"
      : "You can return to the course catalog and try again.",
  );

  useEffect(() => {
    let active = true;
    if (!orderId) return;
    fetch("/api/checkout/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    })
      .then((response) => requestJson<{ status: string }>(response))
      .then((result) => {
        if (active) setMessage(result.status === "paid" ? "This order is already paid. Open your learning library to continue." : "No payment was taken. You can try checkout again whenever you’re ready.");
      })
      .catch((cause: unknown) => {
        if (active) setMessage(cause instanceof Error ? cause.message : "Could not update checkout status.");
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  return (
    <section className="checkout-status-page">
      <div className="checkout-status-card">
        <CircleX className="checkout-status-icon is-error" size={38} />
        <span className="eyebrow">CHECKOUT CANCELLED</span>
        <h1>No problem. You can come back any time.</h1>
        <p>{message}</p>
        <div className="checkout-status-actions"><Link className="button" href="/courses">Browse courses</Link><Link className="button button-secondary" href="/my-learning">My learning</Link></div>
      </div>
    </section>
  );
}
