"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type AuthMode =
  | "sign-in"
  | "register"
  | "verify-email"
  | "forgot-password"
  | "verify-reset-otp"
  | "reset-password"
  | "account";
type AuthField = "name" | "email" | "phone" | "password" | "confirmPassword" | "otp";
type AuthFields = Record<AuthField, string>;
type AuthUser = { name: string; email: string };

const emptyFields: AuthFields = {
  name: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  otp: "",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function authErrorMessage(error: { message?: string } | null | undefined) {
  return error?.message || "Authentication request failed. Please try again.";
}

export function AuthDialog({
  open,
  onOpenChange,
  currentUser,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: AuthUser | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [fields, setFields] = useState<AuthFields>(emptyFields);
  const [errors, setErrors] = useState<Partial<Record<AuthField, string>>>({});
  const [feedback, setFeedback] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const [pending, setPending] = useState(false);
  const [accountUser, setAccountUser] = useState<AuthUser | null>(null);
  const visibleUser = currentUser ?? accountUser;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();

    if (open) {
      const frame = window.requestAnimationFrame(() => {
        if (mode === "register") nameRef.current?.focus();
        else if (mode === "sign-in" || mode === "forgot-password") {
          emailRef.current?.focus();
        }
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [mode, open]);

  function showFeedback(message: string, isError = false) {
    setFeedback(message);
    setFeedbackIsError(isError);
  }

  function updateField(field: AuthField, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    showFeedback("");
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrors({});
    showFeedback("");
    setFields((current) => ({
      ...current,
      password: "",
      confirmPassword: "",
      otp: "",
    }));
  }

  function handleClose() {
    setFields(emptyFields);
    setErrors({});
    showFeedback("");
    setMode(visibleUser ? "account" : "sign-in");
    onOpenChange(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    showFeedback("");

    const email = fields.email.trim().toLowerCase();
    const nextErrors: Partial<Record<AuthField, string>> = {};
    const emailModes: AuthMode[] = ["sign-in", "register", "forgot-password"];

    if (emailModes.includes(mode)) {
      if (!email) nextErrors.email = "Enter your email address.";
      else if (!emailPattern.test(email)) {
        nextErrors.email = "Enter a valid email address.";
      }
    }

    if (mode === "register" && !fields.name.trim()) {
      nextErrors.name = "Enter your name.";
    }
    if (mode === "sign-in" && !fields.password) {
      nextErrors.password = "Enter your password.";
    }
    if (
      (mode === "verify-email" || mode === "verify-reset-otp") &&
      !/^\d{6}$/.test(fields.otp)
    ) {
      nextErrors.otp = "Enter the 6-digit code from your email.";
    }
    if (mode === "register" || mode === "reset-password") {
      if (fields.password.length < 8) {
        nextErrors.password = "Use at least 8 characters.";
      }
      if (fields.confirmPassword !== fields.password) {
        nextErrors.confirmPassword = "Passwords do not match.";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPending(true);
    try {
      if (mode === "register") {
        const result = await authClient.signUp.email({
          name: fields.name.trim(),
          email,
          password: fields.password,
          ...(fields.phone.trim() ? { phone: fields.phone.trim() } : {}),
        });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        setFields((current) => ({
          ...current,
          email,
          password: "",
          confirmPassword: "",
          otp: "",
        }));
        setMode("verify-email");
        showFeedback(`A verification code has been sent to ${email}.`);
        return;
      }

      if (mode === "sign-in") {
        const result = await authClient.signIn.email({
          email,
          password: fields.password,
        });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        setAccountUser({
          name: result.data.user.name,
          email: result.data.user.email,
        });
        setMode("account");
        showFeedback("You’re signed in.");
        return;
      }

      if (mode === "verify-email") {
        const result = await authClient.emailOtp.verifyEmail({
          email: fields.email,
          otp: fields.otp,
        });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        const sessionResult = await authClient.getSession();
        if (sessionResult.data?.user) {
          setAccountUser({
            name: sessionResult.data.user.name,
            email: sessionResult.data.user.email,
          });
          setMode("account");
          showFeedback("Your email is verified and you’re signed in.");
        } else {
          setMode("sign-in");
          showFeedback("Your email is verified. Sign in to continue.");
        }
        return;
      }

      if (mode === "forgot-password") {
        const result = await authClient.emailOtp.requestPasswordReset({ email });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        setFields((current) => ({ ...current, email, otp: "" }));
        setMode("verify-reset-otp");
        showFeedback(
          "If an account exists for this email, a password reset code has been sent.",
        );
        return;
      }

      if (mode === "verify-reset-otp") {
        const result = await authClient.emailOtp.checkVerificationOtp({
          email: fields.email,
          type: "forget-password",
          otp: fields.otp,
        });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        setMode("reset-password");
        showFeedback("Code verified. Choose a new password.");
        return;
      }

      if (mode === "reset-password") {
        const result = await authClient.emailOtp.resetPassword({
          email: fields.email,
          otp: fields.otp,
          password: fields.password,
        });
        if (result.error) {
          showFeedback(authErrorMessage(result.error), true);
          return;
        }
        setFields((current) => ({
          ...current,
          password: "",
          confirmPassword: "",
          otp: "",
        }));
        setMode("sign-in");
        showFeedback("Password updated. Sign in with your new password.");
      }
    } catch {
      showFeedback(
        "Could not reach the authentication service. Check the server configuration and try again.",
        true,
      );
    } finally {
      setPending(false);
    }
  }

  async function resendVerificationCode() {
    setPending(true);
    showFeedback("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: fields.email,
        type: "email-verification",
      });
      if (result.error) {
        showFeedback(authErrorMessage(result.error), true);
        return;
      }
      showFeedback("A new verification code has been sent.");
    } catch {
      showFeedback("Could not send the code. Check your connection and try again.", true);
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    showFeedback("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        showFeedback(authErrorMessage(result.error), true);
        return;
      }
      setAccountUser(null);
      setMode("sign-in");
      showFeedback("You’ve signed out.");
    } catch {
      showFeedback("Could not sign out. Check your connection and try again.", true);
    } finally {
      setPending(false);
    }
  }

  const activeMode: AuthMode = currentUser ? "account" : mode;
  const titles: Record<AuthMode, string> = {
    "sign-in": "Welcome back",
    register: "Create your account",
    "verify-email": "Verify your email",
    "forgot-password": "Reset your password",
    "verify-reset-otp": "Enter your reset code",
    "reset-password": "Choose a new password",
    account: "Your account",
  };
  const descriptions: Record<AuthMode, string> = {
    "sign-in": "Sign in to continue learning with Coding World.",
    register: "Start building your next chapter in tech.",
    "verify-email": `We sent a 6-digit code to ${fields.email}.`,
    "forgot-password": "Enter the email address linked to your account.",
    "verify-reset-otp": `Enter the code sent to ${fields.email}.`,
    "reset-password": "Your code is verified. Choose a strong new password.",
    account: visibleUser
      ? `Signed in as ${visibleUser.email}.`
      : "Your Coding World account.",
  };

  return (
    <dialog
      ref={dialogRef}
      className="auth-dialog"
      aria-labelledby="auth-dialog-title"
      aria-describedby="auth-dialog-description"
      onClose={handleClose}
      onClick={(event) => {
        const dialog = dialogRef.current;
        if (event.target === dialog) dialog?.close();
      }}
    >
      <div className="auth-panel">
        <div className="auth-content">
          <div className="auth-topbar">
            <div className="auth-brand">
              <Image
                className="auth-logo"
                src="/images/logo.webp"
                alt="Coding World"
                width={640}
                height={163}
                priority
              />
              <span className="auth-brand-copy">
                <small>Member access</small>
              </span>
            </div>
            <button
              className="auth-close"
              type="button"
              aria-label="Close account dialog"
              onClick={() => dialogRef.current?.close()}
            >
              <X size={18} />
            </button>
          </div>

          {(mode === "forgot-password" ||
            mode === "verify-reset-otp" ||
            mode === "reset-password") && (
            <button
              className="auth-back"
              type="button"
              onClick={() =>
                changeMode(
                  mode === "forgot-password"
                    ? "sign-in"
                    : mode === "verify-reset-otp"
                      ? "forgot-password"
                      : "verify-reset-otp",
                )
              }
            >
              {mode === "forgot-password" ? "Back to sign in" : "Back"}
            </button>
          )}

          <div className="auth-heading">
            <span className="auth-kicker">Learn. Build. Grow.</span>
            <h2 id="auth-dialog-title">{titles[activeMode]}</h2>
            <p id="auth-dialog-description">{descriptions[activeMode]}</p>
          </div>

          {activeMode === "account" ? (
            <div className="auth-account">
              <div className="auth-account-mark" aria-hidden="true">
                {visibleUser?.name.slice(0, 1).toUpperCase() ?? "✓"}
              </div>
              <p>
                {visibleUser
                  ? `Welcome, ${visibleUser.name}.`
                  : "Your email has been verified."}
              </p>
              {visibleUser ? (
                <button
                  className="auth-submit"
                  type="button"
                  disabled={pending}
                  onClick={signOut}
                >
                  {pending ? "Signing out…" : "Sign out"}
                </button>
              ) : (
                <button
                  className="auth-submit"
                  type="button"
                  onClick={() => changeMode("sign-in")}
                >
                  Continue to sign in <span aria-hidden="true">↗</span>
                </button>
              )}
              <p
                className={`auth-feedback${feedbackIsError ? " is-error" : ""}`}
                role="status"
                aria-live="polite"
              >
                {feedback}
              </p>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {mode === "register" && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    ref={nameRef}
                    id="auth-name"
                    name="name"
                    autoComplete="name"
                    required
                    value={fields.name}
                    onChange={(event) => updateField("name", event.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "auth-name-error" : undefined}
                  />
                  {errors.name && (
                    <span className="auth-field-error" id="auth-name-error">
                      {errors.name}
                    </span>
                  )}
                </div>
              )}

              {(mode === "sign-in" ||
                mode === "register" ||
                mode === "forgot-password") && (
                <div className="auth-field">
                  <label htmlFor="auth-email">Email address</label>
                  <input
                    ref={mode === "register" ? undefined : emailRef}
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={fields.email}
                    onChange={(event) => updateField("email", event.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "auth-email-error" : undefined}
                  />
                  {errors.email && (
                    <span className="auth-field-error" id="auth-email-error">
                      {errors.email}
                    </span>
                  )}
                </div>
              )}

              {mode === "register" && (
                <div className="auth-field">
                  <label htmlFor="auth-phone">
                    Phone number <span className="auth-optional">Optional</span>
                  </label>
                  <input
                    id="auth-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={fields.phone}
                    onChange={(event) => updateField("phone", event.target.value)}
                  />
                </div>
              )}

              {(mode === "verify-email" || mode === "verify-reset-otp") && (
                <div className="auth-field">
                  <label htmlFor="auth-otp">6-digit verification code</label>
                  <input
                    id="auth-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={fields.otp}
                    onChange={(event) =>
                      updateField("otp", event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    aria-invalid={Boolean(errors.otp)}
                    aria-describedby={errors.otp ? "auth-otp-error" : undefined}
                  />
                  {errors.otp && (
                    <span className="auth-field-error" id="auth-otp-error">
                      {errors.otp}
                    </span>
                  )}
                </div>
              )}

              {mode === "sign-in" && (
                <div className="auth-field">
                  <label htmlFor="auth-password">Password</label>
                  <input
                    id="auth-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={fields.password}
                    onChange={(event) => updateField("password", event.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={
                      errors.password ? "auth-password-error" : undefined
                    }
                  />
                  {errors.password && (
                    <span className="auth-field-error" id="auth-password-error">
                      {errors.password}
                    </span>
                  )}
                </div>
              )}

              {(mode === "register" || mode === "reset-password") && (
                <div className="auth-password-grid">
                  <div className="auth-field">
                    <label htmlFor="auth-password">Password</label>
                    <input
                      id="auth-password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={fields.password}
                      onChange={(event) => updateField("password", event.target.value)}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        errors.password ? "auth-password-error" : undefined
                      }
                    />
                    {errors.password && (
                      <span className="auth-field-error" id="auth-password-error">
                        {errors.password}
                      </span>
                    )}
                  </div>
                  <div className="auth-field">
                    <label htmlFor="auth-confirm-password">Confirm password</label>
                    <input
                      id="auth-confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={fields.confirmPassword}
                      onChange={(event) =>
                        updateField("confirmPassword", event.target.value)
                      }
                      aria-invalid={Boolean(errors.confirmPassword)}
                      aria-describedby={
                        errors.confirmPassword
                          ? "auth-confirm-password-error"
                          : undefined
                      }
                    />
                    {errors.confirmPassword && (
                      <span
                        className="auth-field-error"
                        id="auth-confirm-password-error"
                      >
                        {errors.confirmPassword}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {mode === "sign-in" && (
                <div className="auth-form-options">
                  <span>Use your Coding World account</span>
                  <button
                    className="auth-text-button"
                    type="button"
                    onClick={() => changeMode("forgot-password")}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {mode === "verify-email" && (
                <button
                  className="auth-secondary-action"
                  type="button"
                  disabled={pending}
                  onClick={resendVerificationCode}
                >
                  Resend verification code
                </button>
              )}

              <button className="auth-submit" type="submit" disabled={pending}>
                {pending
                  ? "Please wait…"
                  : mode === "register"
                    ? "Create account"
                    : mode === "verify-email"
                      ? "Verify email"
                      : mode === "forgot-password"
                        ? "Send reset code"
                        : mode === "verify-reset-otp"
                          ? "Verify code"
                          : mode === "reset-password"
                            ? "Update password"
                            : "Sign in"}
                {!pending && <span aria-hidden="true">↗</span>}
              </button>

              <p
                className={`auth-feedback${feedbackIsError ? " is-error" : ""}`}
                role="status"
                aria-live="polite"
              >
                {feedback}
              </p>
            </form>
          )}

          {(activeMode === "sign-in" || activeMode === "register") && (
            <div className="auth-switch">
              <span>
                {activeMode === "register"
                  ? "Already have an account?"
                  : "New to Coding World?"}
              </span>
              <button
                className="auth-text-button"
                type="button"
                onClick={() =>
                  changeMode(activeMode === "register" ? "sign-in" : "register")
                }
              >
                {activeMode === "register" ? "Sign in" : "Create account"}
              </button>
            </div>
          )}

          <p className="auth-security-note">
            Verification codes expire after 10 minutes and can only be used once.
          </p>
        </div>
      </div>
    </dialog>
  );
}
