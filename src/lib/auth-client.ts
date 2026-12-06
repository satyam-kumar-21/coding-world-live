"use client";

import { useCallback, useEffect, useState } from "react";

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
    getCurrentSession()
      .then(({ user: currentUser }) => {
        if (active) {
          setUser(currentUser);
          setError(null);
        }
      })
      .catch((sessionError: unknown) => {
        if (active) {
          setUser(null);
          setError(
            sessionError instanceof Error
              ? sessionError.message
              : "Could not load your account session.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const { user: currentUser } = await getCurrentSession();
      setUser(currentUser);
      setError(null);
    } catch (sessionError) {
      setUser(null);
      setError(
        sessionError instanceof Error
          ? sessionError.message
          : "Could not load your account session.",
      );
      throw sessionError;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { user, error, isLoading, refresh };
}
