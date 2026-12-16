"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body: { message?: string } = await response.json();
      if (!response.ok) throw new Error(body.message || "Could not sign in.");
      router.push("/admin");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="section-space admin-shell">
      <div className="container admin-login-card">
        <span className="eyebrow">Admin access</span>
        <h1>Sign in to manage courses.</h1>
        <p className="muted">
          Admin credentials are configured privately in the server environment.
        </p>
        <form className="admin-form" onSubmit={submit}>
          <label>
            Admin email
            <input
              autoComplete="username"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {message && <p className="admin-feedback" role="alert">{message}</p>}
          <button className="button" type="submit" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <Link className="admin-back-link" href="/">
          Back to Coding World
        </Link>
      </div>
    </section>
  );
}
