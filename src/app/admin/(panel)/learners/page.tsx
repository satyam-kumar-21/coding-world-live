"use client";

import { Search, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

type Learner = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  verified: boolean;
  status: "active" | "suspended";
  createdAt: string;
  courseCount: number;
};

export default function AdminLearnersPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadLearners() {
    const response = await fetch("/api/admin/learners", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Could not load learners.");
    setLearners(result.learners);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadLearners()
        .catch((error: unknown) =>
          setMessage(error instanceof Error ? error.message : "Could not load learners."),
        )
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function toggleStatus(learner: Learner) {
    setMessage("");
    const status = learner.status === "active" ? "suspended" : "active";
    try {
      const response = await fetch("/api/admin/learners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: learner.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not update learner.");
      await loadLearners();
      setMessage(`Learner account ${status}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update learner.");
    }
  }

  const filtered = learners.filter((learner) =>
    `${learner.name} ${learner.email}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="admin-page">
      <header className="admin-page-heading">
        <div><span className="admin-kicker">PEOPLE</span><h1>Learners</h1><p>Review learner accounts and course activity.</p></div>
        <span className="admin-count-pill"><UserRound size={15} /> {learners.length} accounts</span>
      </header>
      {message && <p className="admin-inline-error" role="status">{message}</p>}
      <section className="admin-card admin-list-card">
        <div className="admin-list-toolbar">
          <div><h2>All learners</h2><p>Suspending an account revokes its active sessions.</p></div>
          <label className="admin-search"><Search size={16} /><input aria-label="Search learners" onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" value={query} /></label>
        </div>
        {loading ? <p className="admin-loading">Loading learners…</p> : message && learners.length === 0 ? (
          <div className="admin-empty-state"><UserRound size={24} /><strong>Learner data unavailable</strong><span>Resolve the issue above and reload to try again.</span></div>
        ) : filtered.length ? (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Learner</th><th>Joined</th><th>Courses</th><th>Account</th><th>Action</th></tr></thead>
              <tbody>{filtered.map((learner) => (
                <tr key={learner.id}>
                  <td><strong>{learner.name}</strong><small>{learner.email}</small></td>
                  <td>{new Date(learner.createdAt).toLocaleDateString()}</td>
                  <td>{learner.courseCount}</td>
                  <td><span className={`admin-order-badge is-${learner.status}`}>{learner.status}</span>{learner.verified && <span className="admin-verified"><ShieldCheck size={13} /> Verified</span>}</td>
                  <td><button className="admin-table-action" onClick={() => void toggleStatus(learner)} type="button">{learner.status === "active" ? "Suspend" : "Restore"}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="admin-empty-state"><UserRound size={24} /><strong>No learners found</strong><span>Try changing your search or invite learners from the public sign-up page.</span></div>}
      </section>
    </div>
  );
}
