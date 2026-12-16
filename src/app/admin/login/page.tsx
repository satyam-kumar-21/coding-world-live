"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { readJsonResponse as readJson } from "@/lib/client-response";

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
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ email, password }),
      });
      await readJson<{ message?: string }>(response);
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
        <span className="eyebrow">ADMIN ACCESS</span>
        <h1>Admin sign in</h1>
        <p className="muted">
          Sign in with the administrator account configured for this site.
        </p>
        <form className="admin-form" onSubmit={submit}>
          <label>
            Email address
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
          {message && (
            <p className="admin-feedback admin-login-feedback" role="alert">
              {message}
            </p>
          )}
          <button
            className="button admin-login-submit"
            type="submit"
            disabled={pending}
          >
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
