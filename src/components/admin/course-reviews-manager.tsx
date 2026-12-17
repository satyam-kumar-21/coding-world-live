"use client";

import { Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { readJsonResponse } from "@/lib/client-response";

type AdminCourseReview = {
  id: string;
  reviewerName: string;
  rating: number;
  testimonial: string;
  source: "learner" | "admin";
  status: "pending" | "approved";
  createdAt: string;
};

export function CourseReviewsManager({ courseId }: { courseId: string }) {
  const [reviews, setReviews] = useState<AdminCourseReview[]>([]);
  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState("5");
  const [testimonial, setTestimonial] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadReviews = useCallback(async () => {
    const response = await fetch(
      `/api/admin/courses/${encodeURIComponent(courseId)}/reviews`,
      { cache: "no-store" },
    );
    const result = await readJsonResponse<{ reviews: AdminCourseReview[] }>(
      response,
    );
    return result.reviews;
  }, [courseId]);

  useEffect(() => {
    let active = true;
    loadReviews()
      .then((result) => {
        if (active) setReviews(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Course reviews could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadReviews]);

  async function addTestimonial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(courseId)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewerName,
            rating: Number(rating),
            testimonial,
          }),
        },
      );
      const result = await readJsonResponse<{ review: AdminCourseReview }>(
        response,
      );
      setReviews((current) => [result.review, ...current]);
      setReviewerName("");
      setRating("5");
      setTestimonial("");
      setMessage("Testimonial published.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Testimonial could not be added.",
      );
    } finally {
      setPending(false);
    }
  }

  async function approveReview(review: AdminCourseReview) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await readJsonResponse(
        await fetch(
          `/api/admin/courses/${encodeURIComponent(courseId)}/reviews/${encodeURIComponent(review.id)}`,
          { method: "PATCH" },
        ),
      );
      setReviews((current) =>
        current.map((item) =>
          item.id === review.id ? { ...item, status: "approved" } : item,
        ),
      );
      setMessage("Student review approved and published.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Review could not be approved.",
      );
    } finally {
      setPending(false);
    }
  }

  async function deleteReview(review: AdminCourseReview) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await readJsonResponse(
        await fetch(
          `/api/admin/courses/${encodeURIComponent(courseId)}/reviews/${encodeURIComponent(review.id)}`,
          { method: "DELETE" },
        ),
      );
      setReviews((current) => current.filter((item) => item.id !== review.id));
      setMessage("Review deleted.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Review could not be deleted.",
      );
    } finally {
      setPending(false);
    }
  }

  const pendingCount = reviews.filter(
    (review) => review.status === "pending",
  ).length;

  return (
    <section className="admin-course-reviews">
      <div className="admin-curriculum-heading">
        <div>
          <span className="eyebrow">Ratings &amp; testimonials</span>
          <h3>Manage course reviews</h3>
        </div>
        <span>
          {pendingCount} pending · {reviews.filter((review) => review.status === "approved").length} published
        </span>
      </div>
      <p className="admin-course-reviews-note">
        Student ratings are shown publicly after approval. Testimonials added here are published immediately.
      </p>
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-feedback" role="status">{message}</p>}

      <form className="admin-form admin-course-review-form" onSubmit={addTestimonial}>
        <h4>Add an admin testimonial</h4>
        <div className="admin-form-row">
          <label>
            Display name
            <input
              maxLength={100}
              onChange={(event) => setReviewerName(event.target.value)}
              required
              value={reviewerName}
            />
          </label>
          <label>
            Rating
            <select
              onChange={(event) => setRating(event.target.value)}
              value={rating}
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>{value} / 5 stars</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Testimonial
          <textarea
            maxLength={1500}
            onChange={(event) => setTestimonial(event.target.value)}
            placeholder="Write the testimonial to display on the course page."
            rows={3}
            value={testimonial}
          />
        </label>
        <button className="admin-primary-button" disabled={pending} type="submit">
          {pending ? "Saving…" : "Add and publish"}
        </button>
      </form>

      <div className="admin-course-review-list">
        {loading ? (
          <p className="muted">Loading reviews…</p>
        ) : reviews.length === 0 ? (
          <p className="admin-course-reviews-empty">
            No student reviews or testimonials yet.
          </p>
        ) : reviews.map((review) => (
          <article className="admin-course-review-item" key={review.id}>
            <div className="admin-course-review-item-main">
              <div className="admin-course-review-title">
                <strong>{review.reviewerName}</strong>
                <span className={`admin-course-review-status is-${review.status}`}>
                  {review.status === "pending" ? "Pending approval" : "Published"}
                </span>
                <span className="admin-course-review-source">
                  {review.source === "admin" ? "Admin testimonial" : "Verified purchaser"}
                </span>
              </div>
              <span aria-label={`${review.rating} out of 5 stars`} className="course-review-stars" role="img">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    aria-hidden="true"
                    className={index < review.rating ? "is-filled" : ""}
                    fill={index < review.rating ? "currentColor" : "none"}
                    key={index}
                    size={14}
                  />
                ))}
              </span>
              {review.testimonial && <p>{review.testimonial}</p>}
              <time dateTime={review.createdAt}>
                {new Date(review.createdAt).toLocaleDateString()}
              </time>
            </div>
            <div className="admin-course-review-actions">
              {review.status === "pending" && (
                <button
                  className="admin-secondary-button"
                  disabled={pending}
                  onClick={() => void approveReview(review)}
                  type="button"
                >
                  Approve
                </button>
              )}
              <button
                aria-label={`Delete review by ${review.reviewerName}`}
                className="admin-danger-button"
                disabled={pending}
                onClick={() => void deleteReview(review)}
                type="button"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
