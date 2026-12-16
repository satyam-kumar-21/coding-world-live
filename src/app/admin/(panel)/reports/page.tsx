"use client";

import { Download, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";

type ReportData = {
  overview: {
    learners: number;
    suspendedLearners: number;
    courses: number;
    activeCourses: number;
    paidOrders: number;
    sales: { currency: string; amount: number }[];
  };
  orders: {
    _id: string;
    courseTitle: string;
    userEmail: string;
    amount: number;
    currency: string;
    status: string;
    provider: string;
    createdAt: string;
  }[];
};

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/reports", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof result === "object" &&
            result !== null &&
            "message" in result &&
            typeof result.message === "string"
              ? result.message
              : "Could not load reports.";
          throw new Error(message);
        }
        return result as ReportData;
      })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load reports.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div><span className="admin-kicker">BUSINESS INSIGHTS</span><h1>Reports</h1><p>Review enrollment, revenue, and recent order activity.</p></div>
        <a className="admin-primary-button" href="/api/admin/reports?format=csv"><Download size={16} /> Export orders CSV</a>
      </header>
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {error ? (
        <div className="admin-card admin-empty-state"><strong>Report data is unavailable</strong><span>Fix the issue above and reload this page to try again.</span></div>
      ) : !data ? (
        <div className="admin-card admin-empty-state">Loading your latest report…</div>
      ) : (
        <>
          <section className="admin-stats-grid reports-stats">
            <article className="admin-stat-card"><span>Active learners</span><strong>{data.overview.learners}</strong><small>{data.overview.suspendedLearners} suspended accounts</small></article>
            <article className="admin-stat-card"><span>Active courses</span><strong>{data.overview.activeCourses}</strong><small>{data.overview.courses} total courses</small></article>
            <article className="admin-stat-card"><span>Paid orders</span><strong>{data.overview.paidOrders}</strong><small>Verified transactions</small></article>
          </section>
          <section className="admin-card admin-report-sales">
            <div className="admin-card-heading"><div><span className="admin-kicker">GROSS SALES</span><h2>Revenue by currency</h2></div><span className="admin-card-icon"><TrendingUp size={18} /></span></div>
            {data.overview.sales.length === 0 ? <p className="admin-empty-note">No successful payments recorded yet.</p> : (
              <div className="admin-sales-list">{data.overview.sales.map(({ currency, amount }) => {
                let total = `${(amount / 100).toFixed(2)} ${currency}`;
                try {
                  total = new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
                } catch {
                  // Keep the readable minor-unit fallback for unsupported currency codes.
                }
                return <div key={currency}><span>{currency}</span><strong>{total}</strong></div>;
              })}</div>
            )}
          </section>
          <section className="admin-card admin-report-orders">
            <div className="admin-card-heading"><div><span className="admin-kicker">RECENT ACTIVITY</span><h2>Latest orders</h2></div><span className="admin-report-limit">Most recent 100</span></div>
            {data.orders.length === 0 ? <p className="admin-empty-note">Orders will appear here after learners start purchasing courses.</p> : (
              <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Course</th><th>Learner</th><th>Amount</th><th>Provider</th><th>Status</th><th>Date</th></tr></thead><tbody>
                {data.orders.map((order) => <tr key={order._id}><td>{order.courseTitle}</td><td>{order.userEmail}</td><td>{(order.amount / 100).toFixed(2)} {order.currency}</td><td>{order.provider}</td><td><span className={`admin-order-badge is-${order.status}`}>{order.status}</span></td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>)}
              </tbody></table></div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
