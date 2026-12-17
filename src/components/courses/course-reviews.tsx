"use client";

import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import type { AuthUser } from "@/lib/auth-client";

type CourseReview = {
  id: string;
  reviewerName: string;
  rating: number;
  testimonial: string;
  status: "pending" | "approved";
  createdAt: string;
};

type ReviewData = {
  reviews: CourseReview[];
  averageRating: number;
  reviewCount: number;
  canReview: boolean;
  viewerReview: CourseReview | null;
};

type LoadedReviewData = ReviewData & { courseId: string };

async function readJson<T>(response: Response): Promise<T> {
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "The request could not be completed.";
    throw new Error(message);
  }
  return body as T;
}

function RatingStars({
  rating,
  label,
}: {
  rating: number;
  label: string;
}) {
  return (
    <span aria-label={label} className="course-review-stars" role="img">
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          aria-hidden="true"
          className={index < Math.round(rating) ? "is-filled" : ""}
          fill={index < Math.round(rating) ? "currentColor" : "none"}
          key={index}
          size={15}
        />
      ))}
    </span>
  );
}

export function CourseReviewsSection({
  courseId,
  user,
  onNeedLogin,
}: {
  courseId: string;
  user: AuthUser | null;
  onNeedLogin: () => void;
}) {
  const [data, setData] = useState<LoadedReviewData | null>(null);
  const [rating, setRating] = useState(5);
  const [testimonial, setTestimonial] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/store/courses/${encodeURIComponent(courseId)}/reviews`, {
      cache: "no-store",
    })
      .then((response) => readJson<ReviewData>(response))
      .then((result) => {
        if (active) {
          setData({ ...result, courseId });
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Course reviews could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [courseId, user?.email]);

  const currentData = data?.courseId === courseId ? data : null;

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await readJson<{ review: CourseReview }>(
        await fetch(
          `/api/learner/courses/${encodeURIComponent(courseId)}/reviews`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rating, testimonial }),
          },
        ),
      );
      setData((current) =>
        current
          ? {
              ...current,
              canReview: false,
              viewerReview: result.review,
            }
          : current,
      );
      setTestimonial("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Your review could not be submitted.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="course-reviews-heading"
      className="store-detail-section course-reviews-section"
    >
      <div className="course-reviews-header">
        <div>
          <span className="store-section-kicker">LEARNER FEEDBACK</span>
          <h2 id="course-reviews-heading">Ratings &amp; reviews</h2>
        </div>
        {currentData && currentData.reviewCount > 0 && (
          <div className="course-reviews-summary">
            <strong>{currentData.averageRating.toFixed(1)}</strong>
            <RatingStars
              label={`Average rating ${currentData.averageRating.toFixed(1)} out of 5`}
              rating={currentData.averageRating}
            />
            <span>{currentData.reviewCount} {currentData.reviewCount === 1 ? "review" : "reviews"}</span>
          </div>
        )}
      </div>

      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {!currentData ? (
        <p className="store-loading">Loading course reviews…</p>
      ) : (
        <>
          {currentData.reviews.length > 0 ? (
            <div className="course-reviews-list">
              {currentData.reviews.map((review) => (
                <article className="course-review-card" key={review.id}>
                  <div className="course-review-card-heading">
                    <strong>{review.reviewerName}</strong>
                    <RatingStars
                      label={`${review.rating} out of 5 stars`}
                      rating={review.rating}
                    />
                  </div>
                  {review.testimonial && <p>{review.testimonial}</p>}
                  <time dateTime={review.createdAt}>
                    {new Date(review.createdAt).toLocaleDateString()}
                  </time>
                </article>
              ))}
            </div>
          ) : (
            <p className="course-reviews-empty">
              No reviews yet. Be the first learner to share your experience.
            </p>
          )}

          {currentData.viewerReview?.status === "pending" ? (
            <p className="course-review-pending" role="status">
              Thanks for your review. It will appear here after admin approval.
            </p>
          ) : currentData.viewerReview ? (
            <p className="course-review-pending" role="status">
              Your review is published. Thanks for sharing your experience.
            </p>
          ) : currentData.canReview ? (
            <form className="course-review-form" onSubmit={submitReview}>
              <h3>Share your experience</h3>
              <label>
                Your rating
                <span aria-label={`${rating} out of 5 stars`} className="course-review-rating-input">
                  {Array.from({ length: 5 }, (_, index) => {
                    const value = index + 1;
                    return (
                      <button
                        aria-label={`${value} star${value === 1 ? "" : "s"}`}
                        aria-pressed={rating === value}
                        className={value <= rating ? "is-selected" : ""}
                        key={value}
                        onClick={() => setRating(value)}
                        type="button"
                      >
                        <Star aria-hidden="true" fill="currentColor" size={22} />
                      </button>
                    );
                  })}
                </span>
              </label>
              <label>
                Testimonial <span>(optional)</span>
                <textarea
                  maxLength={1500}
                  onChange={(event) => setTestimonial(event.target.value)}
                  placeholder="What did you think of the course?"
                  rows={4}
                  value={testimonial}
                />
              </label>
              <button className="button" disabled={pending} type="submit">
                {pending ? "Submitting…" : "Submit for approval"}
              </button>
              <small>Only verified course purchasers can submit a rating. Reviews appear after admin approval.</small>
            </form>
          ) : user ? (
            <p className="course-reviews-note">
              Reviews are available to verified purchasers of this course.
            </p>
          ) : (
            <button
              className="course-reviews-sign-in"
              onClick={onNeedLogin}
              type="button"
            >
              Sign in to leave a review
            </button>
          )}
        </>
      )}
    </section>
  );
}
