"use client";

import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  LogOut,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { authRequest, useAuthSession } from "@/lib/auth-client";

export function LearnerProfile() {
  const { user, error: sessionError, isLoading } = useAuthSession();
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingSignOut, setPendingSignOut] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  async function signOut() {
    setPendingSignOut(true);
    setFeedback("");
    try {
      await authRequest("sign-out");
      setFeedback("You have been signed out.");
      setFeedbackIsError(false);
    } catch (error) {
      setFeedback(
        error instanceof Error ? error.message : "Could not sign out.",
      );
      setFeedbackIsError(true);
    } finally {
      setPendingSignOut(false);
    }
  }

  const firstName = user?.name.trim().split(/\s+/)[0] ?? "";
  const initials =
    user?.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CW";

  return (
    <>
      <section className="learner-profile-page">
        <div className="learner-profile-container">
          <nav aria-label="Breadcrumb" className="learner-profile-breadcrumbs">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Account</span>
          </nav>

          {isLoading ? (
            <div className="learner-profile-state" role="status">
              Loading your profile…
            </div>
          ) : user ? (
            <>
              <header className="learner-profile-heading">
                <span className="learner-profile-kicker">LEARNER ACCOUNT</span>
                <h1>Hi, {firstName}</h1>
                <p>
                  Your courses and learning progress, with account details
                  close at hand.
                </p>
              </header>
              {feedback && (
                <p
                  className={`learner-profile-notice${feedbackIsError ? " is-error" : ""}`}
                  role={feedbackIsError ? "alert" : "status"}
                >
                  {feedback}
                </p>
              )}

              <div className="learner-profile-layout">
                <div className="learner-profile-content">
                  <section
                    aria-labelledby="my-learning-title"
                    className="learner-profile-learning"
                  >
                    <div className="learner-profile-learning-icon">
                      <GraduationCap aria-hidden="true" size={22} />
                    </div>
                    <div>
                      <span className="learner-profile-kicker">
                        YOUR LEARNING SPACE
                      </span>
                      <h2 id="my-learning-title">My Learning</h2>
                      <p>
                        Continue your enrolled courses and pick up where you
                        left off.
                      </p>
                    </div>
                    <Link
                      className="learner-profile-learning-link"
                      href="/my-learning"
                    >
                      Open My Learning
                      <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                  </section>

                  <section
                    aria-labelledby="profile-details-title"
                    className="learner-profile-details"
                  >
                    <header>
                      <span className="learner-profile-kicker">
                        ACCOUNT DETAILS
                      </span>
                      <h2 id="profile-details-title">Personal information</h2>
                      <p>
                        Your verified account information is used for course
                        access and purchase records.
                      </p>
                    </header>
                    <div className="learner-profile-fields">
                      <div className="learner-profile-field">
                        <span>
                          <UserRound aria-hidden="true" size={15} />
                          Full name
                        </span>
                        <strong>{user.name}</strong>
                      </div>
                      <div className="learner-profile-field">
                        <span>
                          <Mail aria-hidden="true" size={15} />
                          Email address
                        </span>
                        <strong>{user.email}</strong>
                      </div>
                      <div className="learner-profile-field">
                        <span>
                          <Phone aria-hidden="true" size={15} />
                          Phone number
                        </span>
                        <strong>{user.phone || "Not provided"}</strong>
                      </div>
                      <div className="learner-profile-field">
                        <span>
                          <BadgeCheck aria-hidden="true" size={15} />
                          Account status
                        </span>
                        <strong className="learner-profile-status">
                          Email verified
                        </strong>
                      </div>
                    </div>
                  </section>
                </div>

                <aside className="learner-profile-summary">
                  <div className="learner-profile-avatar" aria-hidden="true">
                    {initials}
                  </div>
                  <span className="learner-profile-verified">
                    <BadgeCheck aria-hidden="true" size={15} />
                    Verified learner
                  </span>
                  <h2>{user.name}</h2>
                  <p>{user.email}</p>

                  <nav aria-label="Account navigation" className="learner-profile-nav">
                    <Link
                      aria-current="page"
                      className="is-current"
                      href="/profile"
                    >
                      <UserRound aria-hidden="true" size={17} />
                      Profile
                      <span>Current</span>
                    </Link>
                    <Link href="/my-learning">
                      <GraduationCap aria-hidden="true" size={17} />
                      My Learning
                      <ArrowRight aria-hidden="true" size={15} />
                    </Link>
                  </nav>

                  <button
                    className="learner-profile-signout"
                    disabled={pendingSignOut}
                    onClick={() => void signOut()}
                    type="button"
                  >
                    <LogOut aria-hidden="true" size={16} />
                    {pendingSignOut ? "Signing out…" : "Sign out"}
                  </button>
                </aside>
              </div>
            </>
          ) : (
            <section className="learner-profile-guest">
              <span className="learner-profile-kicker">MEMBER ACCESS</span>
              <h1>Your learner profile</h1>
              <p>
                Sign in to view your account details and access your course
                library.
              </p>
              {sessionError && (
                <p className="learner-profile-error" role="alert">
                  {sessionError}
                </p>
              )}
              {feedback && (
                <p
                  className={`learner-profile-error${feedbackIsError ? "" : " is-success"}`}
                  role={feedbackIsError ? "alert" : "status"}
                >
                  {feedback}
                </p>
              )}
              <button
                className="learner-profile-primary"
                onClick={() => setAuthOpen(true)}
                type="button"
              >
                Sign in or create an account
                <ArrowRight aria-hidden="true" size={16} />
              </button>
              <Link className="learner-profile-secondary" href="/courses">
                Explore courses
              </Link>
            </section>
          )}
        </div>
      </section>
      <AuthDialog
        onOpenChange={setAuthOpen}
        open={authOpen}
        sessionError={sessionError}
      />
    </>
  );
}
