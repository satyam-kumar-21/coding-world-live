"use client";

import { useEffect, useState } from "react";

const authSessionChangedEvent = "coding-world:auth-session-changed";

export type AuthUser = {
  name: string;
  email: string;
  phone?: string;
};

export type AuthAction =
  | "register"
  | "resend-registration"
  | "verify-registration"
  | "sign-in"
  | "request-password-reset"
  | "verify-password-reset"
  | "reset-password"
  | "sign-out";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(body: unknown, fallback: string) {
  return isRecord(body) && typeof body.message === "string"
    ? body.message
    : fallback;
}

function notifyAuthSessionChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(authSessionChangedEvent));
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("The authentication service returned an invalid response.");
  }
}

export async function authRequest<T>(
  action: AuthAction,
  payload: Record<string, string | undefined> = {},
): Promise<T> {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify({ action, ...payload }),
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(
      getErrorMessage(body, "The authentication request could not be completed."),
    );
  }
  if (!isRecord(body)) {
    throw new Error("The authentication service returned an invalid response.");
  }
  if (
    action === "sign-in" ||
    action === "verify-registration" ||
    action === "sign-out"
  ) {
    notifyAuthSessionChanged();
  }
  return body as T;
}

async function getCurrentSession(): Promise<{ user: AuthUser | null }> {
  const response = await fetch("/api/auth", {
    credentials: "same-origin",
    cache: "no-store",
  });
  const body = await readJson(response);
  if (!response.ok) {
    throw new Error(
      getErrorMessage(body, "Could not load your account session."),
    );
  }
  if (!isRecord(body) || !("user" in body)) {
    throw new Error("The authentication service returned an invalid session.");
  }

  const user = body.user;
  if (user === null) return { user: null };
  if (
    !isRecord(user) ||
    typeof user.name !== "string" ||
    typeof user.email !== "string"
  ) {
    throw new Error("The authentication service returned an invalid session.");
  }
  return {
    user: {
      name: user.name,
      email: user.email,
      ...(typeof user.phone === "string" ? { phone: user.phone } : {}),
    },
  };
}

export function useAuthSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestGeneration = 0;
    const syncSession = () => {
      const currentGeneration = ++requestGeneration;
      setIsLoading(true);
      void getCurrentSession()
        .then(({ user: currentUser }) => {
          if (active && currentGeneration === requestGeneration) {
            setUser(currentUser);
            setError(null);
          }
        })
        .catch((sessionError: unknown) => {
          if (active && currentGeneration === requestGeneration) {
            setUser(null);
            setError(
              sessionError instanceof Error
                ? sessionError.message
                : "Could not load your account session.",
            );
          }
        })
        .finally(() => {
          if (active && currentGeneration === requestGeneration) {
            setIsLoading(false);
          }
        });
    };

    syncSession();
    window.addEventListener(authSessionChangedEvent, syncSession);
    return () => {
      active = false;
      window.removeEventListener(authSessionChangedEvent, syncSession);
    };
  }, []);

  return { user, error, isLoading };
}
