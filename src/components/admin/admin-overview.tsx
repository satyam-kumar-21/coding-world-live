"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CircleDollarSign,
  GraduationCap,
  Plus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type Overview = {
  learners: number;
  suspendedLearners: number;
  courses: number;
  activeCourses: number;
  paidOrders: number;
  sales: { currency: string; amount: number }[];
  recentOrders: {
    _id: string;
    userName: string;
    userEmail: string;
    courseTitle: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }[];
};

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency}`;
  }
}

export function AdminOverview() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch("/api/admin/overview", { cache: "no-store" })
        .then(async (response) => {
          const result: unknown = await response.json();
          if (!response.ok) {
            const message =
              typeof result === "object" &&
              result !== null &&
              "message" in result &&
              typeof result.message === "string"
                ? result.message
                : "Dashboard data is unavailable.";
            throw new Error(message);
          }
          setOverview(result as Overview);
        })
        .catch((cause: unknown) => {
          setError(
            cause instanceof Error ? cause.message : "Dashboard data is unavailable.",
          );
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const revenue = overview?.sales ?? [];
  const amountLabel = revenue.length
    ? revenue.map((item) => formatCurrency(item.amount, item.currency)).join(" · ")
    : "—";

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div>
          <span className="admin-kicker">LEARNING PLATFORM</span>
          <h1>Good to see you.</h1>
          <p>Here’s what’s happening across your learning business.</p>
        </div>
        <Link className="admin-primary-button" href="/admin/courses">
          <Plus size={17} /> Create a course
        </Link>
      </header>

      {error && <p className="admin-inline-error" role="alert">{error}</p>}

      <div className="admin-overview-grid">
        <section className="admin-card admin-stats-card">
          <div className="admin-card-heading">
            <div><span className="admin-kicker">OVERVIEW</span><h2>Platform health</h2></div>
            <span className="admin-card-icon"><GraduationCap size={19} /></span>
          </div>
          <div className="admin-stat-grid">
            <article className="admin-stat">
              <span className="admin-stat-label">Active learners</span>
              <strong>{overview?.learners ?? "—"}</strong>
              <small><Users size={13} /> {overview?.suspendedLearners ?? "—"} suspended</small>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-label">Published courses</span>
              <strong>{overview?.activeCourses ?? "—"}</strong>
              <small><BookOpen size={13} /> {overview?.courses ?? "—"} total courses</small>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-label">Paid orders</span>
              <strong>{overview?.paidOrders ?? "—"}</strong>
              <small><CircleDollarSign size={13} /> Successful purchases</small>
            </article>
            <article className="admin-stat">
              <span className="admin-stat-label">Gross sales</span>
              <strong className="admin-stat-revenue">{amountLabel}</strong>
              <small><ArrowUpRight size={13} /> Across paid orders</small>
            </article>
          </div>
        </section>

        <section className="admin-card admin-quick-card">
          <div className="admin-card-heading">
            <div><span className="admin-kicker">SHORTCUTS</span><h2>Quick actions</h2></div>
          </div>
          <div className="admin-quick-grid">
            <Link href="/admin/courses"><Plus size={18} /><span>Create course</span></Link>
            <Link href="/admin/learners"><Users size={18} /><span>View learners</span></Link>
            <Link href="/admin/settings/payments"><CircleDollarSign size={18} /><span>Set up payments</span></Link>
            <Link href="/admin/reports"><ArrowUpRight size={18} /><span>Open reports</span></Link>
          </div>
        </section>

        <section className="admin-card admin-recent-card">
          <div className="admin-card-heading">
            <div><span className="admin-kicker">SALES</span><h2>Recent orders</h2></div>
            <Link className="admin-card-link" href="/admin/orders">All orders <ArrowRight size={14} /></Link>
          </div>
          {overview?.recentOrders.length ? (
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead><tr><th>Learner</th><th>Course</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {overview.recentOrders.map((order) => (
                    <tr key={order._id}>
                      <td><strong>{order.userName}</strong><small>{order.userEmail}</small></td>
                      <td>{order.courseTitle}</td>
                      <td>{formatCurrency(order.amount, order.currency)}</td>
                      <td><span className={`admin-order-badge is-${order.status}`}>{order.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : error ? (
            <div className="admin-empty-state">
              <CircleDollarSign size={24} />
              <strong>Order data unavailable</strong>
              <span>Resolve the dashboard error above and reload to try again.</span>
            </div>
          ) : (
            <div className="admin-empty-state">
              <CircleDollarSign size={24} />
              <strong>No orders yet</strong>
              <span>Paid and pending course purchases will appear here.</span>
            </div>
          )}
        </section>

        <section className="admin-card admin-launch-card">
          <div className="admin-launch-mark"><GraduationCap size={23} /></div>
          <span className="admin-kicker">LAUNCH CHECKLIST</span>
          <h2>Prepare your first course for learners.</h2>
          <p>Create a course, add its lessons and resources, configure a payment provider, then publish it to the store.</p>
          <div className="admin-launch-steps">
            <Link href="/admin/courses"><span>01</span> Build course <ArrowRight size={14} /></Link>
            <Link href="/admin/settings/payments"><span>02</span> Configure payments <ArrowRight size={14} /></Link>
            <Link href="/courses"><span>03</span> Preview storefront <ArrowRight size={14} /></Link>
          </div>
          <div className="admin-launch-decoration" aria-hidden="true"><ArrowDownRight /></div>
        </section>
      </div>
    </div>
  );
}
