"use client";

import { useEffect, useState } from "react";

type Order = {
  _id: string;
  userName: string;
  userEmail: string;
  courseTitle: string;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  createdAt: string;
};

function formatAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency}`;
  }
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/admin/orders", { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "Could not load orders.");
          setOrders(result.orders);
        })
        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load orders."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div><span className="admin-kicker">REVENUE</span><h1>Orders</h1><p>Track purchases and payment status across course sales.</p></div>
        <a className="admin-secondary-button" href="/api/admin/reports?format=csv">Export CSV</a>
      </header>
      {message && <p className="admin-inline-error" role="alert">{message}</p>}
      <section className="admin-card admin-list-card">
        <div className="admin-list-toolbar"><div><h2>All orders</h2><p>Gateway callbacks update payment status and grant enrollment.</p></div><span className="admin-count-pill">{orders.length} recent orders</span></div>
        {message ? <div className="admin-empty-state"><strong>Order data unavailable</strong><span>Resolve the issue above and reload to try again.</span></div> : orders.length ? <div className="admin-table-scroll"><table className="admin-table">
          <thead><tr><th>Order</th><th>Learner</th><th>Course</th><th>Amount</th><th>Gateway</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>{orders.map((order) => <tr key={order._id}>
            <td><code>{order._id.slice(-8).toUpperCase()}</code></td>
            <td><strong>{order.userName}</strong><small>{order.userEmail}</small></td>
            <td>{order.courseTitle}</td>
            <td>{formatAmount(order.amount, order.currency)}</td>
            <td className="admin-capitalize">{order.provider}</td>
            <td><span className={`admin-order-badge is-${order.status}`}>{order.status}</span></td>
            <td>{new Date(order.createdAt).toLocaleDateString()}</td>
          </tr>)}</tbody>
        </table></div> : <div className="admin-empty-state"><strong>No orders recorded</strong><span>Orders appear here after a learner starts checkout.</span></div>}
      </section>
    </div>
  );
}
