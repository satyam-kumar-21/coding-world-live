"use client";

import {
  ArrowUpRight,
  Award,
  BookOpen,
  ChevronDown,
  CircleCheck,
  FileDown,
  GraduationCap,
  Layers3,
  LockKeyhole,
  Play,
  ShoppingBag,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { CourseReviewsSection } from "@/components/courses/course-reviews";
import { useAuthSession, type AuthUser } from "@/lib/auth-client";

export type StoreCourse = {
  id: string;
  slug?: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  language: string;
  price: string;
  priceAmountMinor?: number;
  listPriceAmountMinor?: number;
  discountReason?: string;
  currency?: string;
  certificateEnabled?: boolean;
  imageUrl?: string;
  modules?: { id: string; title: string }[];
  learningOutcomes: string[];
  lectureCount: number;
};

type CheckoutResult =
  | {
      provider: "razorpay";
      orderId: string;
      providerOrderId: string;
      keyId: string;
      amount: number;
      currency: string;
      name: string;
      description: string;
    }
  | { provider: "stripe" | "paypal"; orderId: string; checkoutUrl: string };

type RazorpayResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { email: string };
  theme: { color: string };
  handler: (result: RazorpayResult) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

async function loadRazorpay() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Razorpay could not load.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("Razorpay could not load."));
    };
    document.body.appendChild(script);
  });
}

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

function CoursePurchaseButton({
  course,
  user,
  enrolled,
  checkingEnrollment,
  enrollmentError,
  onNeedLogin,
}: {
  course: Pick<StoreCourse, "id" | "title">;
  user: AuthUser | null;
  enrolled: boolean;
  checkingEnrollment: boolean;
  enrollmentError: string;
  onNeedLogin: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function purchase() {
    if (!user) {
      onNeedLogin();
      return;
    }
    setPending(true);
    setError("");
    try {
      const checkout = await readJson<CheckoutResult>(
        await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId: course.id }),
        }),
      );
      if (checkout.provider === "stripe" || checkout.provider === "paypal") {
        window.location.assign(checkout.checkoutUrl);
        return;
      }

      if (checkout.provider !== "razorpay") {
        throw new Error("The selected payment provider is not supported.");
      }

      await loadRazorpay();
      if (!window.Razorpay) throw new Error("Razorpay checkout did not initialize.");
      const gateway = new window.Razorpay({
        key: checkout.keyId,
        order_id: checkout.providerOrderId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        prefill: { email: user.email },
        theme: { color: "#1c68b2" },
        handler: (result) => {
          void fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: checkout.orderId,
              paymentId: result.razorpay_payment_id,
              signature: result.razorpay_signature,
            }),
          })
            .then((response) => readJson(response))
            .then(() =>
              router.push(`/checkout/complete?provider=razorpay&orderId=${encodeURIComponent(checkout.orderId)}`),
            )
            .catch((cause: unknown) => {
              setError(cause instanceof Error ? cause.message : "Could not verify the payment.");
              setPending(false);
            });
        },
        modal: {
          ondismiss: () => setPending(false),
        },
      });
      gateway.open();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start checkout.");
      setPending(false);
    }
  }

  if (enrolled) {
    return (
      <div className="course-purchase-action">
        <Link
          className="course-purchase-button"
          href={`/learn/${encodeURIComponent(course.id)}`}
        >
          <Play size={16} />
          Watch now
          <ArrowUpRight size={15} />
        </Link>
      </div>
    );
  }

  return (
    <div className="course-purchase-action">
      <button
        className="course-purchase-button"
        disabled={pending || checkingEnrollment || Boolean(enrollmentError)}
        onClick={() => void purchase()}
        type="button"
      >
        <ShoppingBag size={16} />
        {pending
          ? "Opening secure checkout…"
          : checkingEnrollment
            ? "Checking access…"
            : enrollmentError
              ? "Access check unavailable"
              : user
                ? "Enroll now"
                : "Sign in to enroll"}
        <ArrowUpRight size={15} />
      </button>
      {error && <span className="course-purchase-error" role="alert">{error}</span>}
    </div>
  );
}

function useLearnerCourseAccess(
  user: AuthUser | null,
  sessionLoading: boolean,
) {
  const [access, setAccess] = useState<{
    email: string;
    ids: Set<string>;
  } | null>(null);
  const [requestError, setRequestError] = useState<{
    email: string;
    message: string;
  } | null>(null);
  const userEmail = user?.email;

  useEffect(() => {
    if (sessionLoading || !userEmail) return;

    let active = true;
    const email = userEmail;
    fetch("/api/learner/courses?idsOnly=1", { cache: "no-store" })
      .then((response) =>
        readJson<{ courseIds: string[] }>(response),
      )
      .then(({ courseIds }) => {
        if (!active) return;
        setAccess({ email, ids: new Set(courseIds) });
        setRequestError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setRequestError({
          email,
          message:
            cause instanceof Error
              ? cause.message
              : "Could not verify your course access.",
        });
      });

    return () => {
      active = false;
    };
  }, [sessionLoading, userEmail]);

  const currentAccess = userEmail && access?.email === userEmail ? access : null;
  const error =
    userEmail && requestError?.email === userEmail
      ? requestError.message
      : "";

  return {
    courseIds: currentAccess?.ids ?? new Set<string>(),
    isLoading:
      sessionLoading ||
      Boolean(userEmail && !currentAccess && !error),
    error,
  };
}

function formatPrice(amount: number | undefined, currency: string | undefined, fallback: string) {
  if (!amount || !currency) return fallback;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100);
  } catch {
    return fallback;
  }
}

function CoursePrice({
  course,
  detail = false,
}: {
  course: Pick<
    StoreCourse,
    "price" | "priceAmountMinor" | "listPriceAmountMinor" | "discountReason" | "currency"
  >;
  detail?: boolean;
}) {
  const amount = course.priceAmountMinor;
  const listAmount = course.listPriceAmountMinor ?? amount;
  const hasDiscount =
    typeof amount === "number" &&
    typeof listAmount === "number" &&
    listAmount > amount;
  const discountPercent =
    hasDiscount && listAmount
      ? Math.round(((listAmount - amount) / listAmount) * 100)
      : 0;
  return (
    <div className={`store-offer-price${detail ? " is-detail" : ""}`}>
      <div className="store-offer-main">
        <strong className={detail ? "store-enrollment-price" : undefined}>
          {formatPrice(amount, course.currency, course.price)}
        </strong>
        {hasDiscount && (
          <>
            <span className="store-list-price">
              {formatPrice(listAmount, course.currency, course.price)}
            </span>
            <span className="store-discount-percent">{discountPercent}% off</span>
          </>
        )}
      </div>
      {hasDiscount && course.discountReason && (
        <span className="store-discount-reason">{course.discountReason}</span>
      )}
    </div>
  );
}

function formatLectureDuration(seconds?: number) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 1) return "";
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const remainingSeconds = rounded % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function CourseStore({
  initialCourses,
}: {
  initialCourses?: StoreCourse[];
}) {
  const [courses, setCourses] = useState<StoreCourse[]>(
    () => initialCourses ?? [],
  );
  const [loading, setLoading] = useState(!initialCourses);
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const { user, error: sessionError, isLoading: sessionLoading } = useAuthSession();
  const learnerCourseAccess = useLearnerCourseAccess(user, sessionLoading);

  useEffect(() => {
    if (initialCourses) return;
    let active = true;
    fetch("/api/store/courses", { cache: "no-store" })
      .then((response) => readJson<{ courses: StoreCourse[] }>(response))
      .then((result) => {
        if (active) setCourses(result.courses);
      })
      .catch((cause: unknown) =>
        active && setError(cause instanceof Error ? cause.message : "Could not load courses."),
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCourses]);

  return (
    <>
      <section className="section-space store-section">
        <div className="container">
          <div className="store-section-heading">
            <div>
              <span className="eyebrow">THE COURSE STORE</span>
              <h2 className="section-title">Choose your next <span className="gradient-text">learning goal.</span></h2>
              <p className="body-copy">Practical, instructor-led courses with clear lessons, useful resources, and two-year course access.</p>
            </div>
            {user && <Link className="store-learning-link" href="/my-learning"><GraduationCap size={16} /> My learning</Link>}
          </div>
          {error && <p className="admin-inline-error" role="alert">{error}</p>}
          {loading ? (
            <p className="store-loading">Loading the course catalog…</p>
          ) : error ? (
            <div className="store-empty">
              <BookOpen size={24} />
              <strong>Course catalog unavailable</strong>
              <span>Refresh this page to try again.</span>
            </div>
          ) : courses.length === 0 ? (
            <div className="store-empty">
              <BookOpen size={24} />
              <strong>Courses are being prepared</strong>
              <span>Published courses will appear here as soon as they are ready.</span>
            </div>
          ) : (
            <div className="store-course-grid">
              {courses.map((course) => (
                <article className="store-course-card" key={course.id}>
                  <Link aria-label={`View ${course.title}`} className="store-course-art" href={`/courses/${course.slug ?? course.id}`}>
                    {course.imageUrl && <Image alt="" className="store-course-image" fill sizes="(max-width: 620px) 100vw, (max-width: 900px) 50vw, 33vw" src={course.imageUrl} unoptimized />}
                    <span>{course.category}</span>
                    {!course.imageUrl && <strong>{course.title.slice(0, 1)}</strong>}
                  </Link>
                  <div className="store-course-content">
                    <div className="store-course-meta"><span>{course.level}</span><span>{course.language}</span></div>
                    <Link className="store-course-title" href={`/courses/${course.slug ?? course.id}`}>{course.title}</Link>
                    <p>{course.subtitle}</p>
                    <div className="store-course-facts"><span><BookOpen size={14} /> {course.lectureCount} lessons</span><span><CircleCheck size={14} /> 2-year access</span></div>
                    <div className="store-course-bottom">
                      <CoursePrice course={course} />
                      <CoursePurchaseButton
                        checkingEnrollment={learnerCourseAccess.isLoading}
                        course={course}
                        enrolled={learnerCourseAccess.courseIds.has(course.id)}
                        enrollmentError={learnerCourseAccess.error}
                        onNeedLogin={() => setAuthOpen(true)}
                        user={user}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          {learnerCourseAccess.error && (
            <p className="store-session-note" role="alert">
              Could not verify existing course access. Refresh the page before enrolling.
            </p>
          )}
          {sessionError && <p className="store-session-note">{sessionError}</p>}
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

export function CourseDetailClient({
  courseId,
  initialCourse,
}: {
  courseId: string;
  initialCourse?: CourseDetail;
}) {
  const [fetchedCourse, setFetchedCourse] = useState<CourseDetail | null>(null);
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(
    () => new Set(initialCourse?.modules.slice(0, 1).map((module) => module.id)),
  );
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const { user, error: sessionError, isLoading: sessionLoading } = useAuthSession();
  const learnerCourseAccess = useLearnerCourseAccess(user, sessionLoading);

  useEffect(() => {
    if (initialCourse) return;
    let active = true;
    fetch(`/api/store/courses/${encodeURIComponent(courseId)}`, { cache: "no-store" })
      .then((response) => readJson<{ course: CourseDetailData["course"] }>(response))
      .then((result) => {
        if (!result.course) throw new Error("Course details are unavailable.");
        if (active) {
          setFetchedCourse(result.course);
          setExpandedModuleIds(
            new Set(result.course.modules.slice(0, 1).map((module) => module.id)),
          );
        }
      })
      .catch((cause: unknown) =>
        active && setError(cause instanceof Error ? cause.message : "Could not load course."),
      );
    return () => {
      active = false;
    };
  }, [courseId, initialCourse]);

  const course = initialCourse ?? fetchedCourse;

  if (error) {
    return <section className="store-detail"><div className="container"><p className="admin-inline-error">{error}</p><Link className="store-back-link" href="/courses">Back to courses</Link></div></section>;
  }
  if (!course) {
    return <section className="store-detail"><div className="container"><p className="store-loading">Loading course details…</p></div></section>;
  }
  const moduleGroups = course.modules.map((module, moduleIndex) => {
    const lectures = course.lectures.filter(
      (lecture) => lecture.moduleId === module.id,
    );
    const firstLessonNumber = course.modules
      .slice(0, moduleIndex)
      .reduce(
        (total, previousModule) =>
          total +
          course.lectures.filter(
            (lecture) => lecture.moduleId === previousModule.id,
          ).length,
        1,
      );
    return { module, lectures, firstLessonNumber };
  });
  const allModulesExpanded =
    moduleGroups.length > 0 &&
    moduleGroups.every(({ module }) => expandedModuleIds.has(module.id));
  const resourceCount = course.lectures.reduce(
    (total, lecture) => total + lecture.resources.length,
    0,
  );

  function toggleModule(moduleId: string) {
    setExpandedModuleIds((current) => {
      const next = new Set(current);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }

  function toggleAllModules() {
    setExpandedModuleIds(
      allModulesExpanded
        ? new Set()
        : new Set(moduleGroups.map(({ module }) => module.id)),
    );
  }

  return (
    <>
      <section className="store-detail">
        <div className="container">
          <div className="store-detail-grid">
            <header className="store-detail-hero">
              <span className="store-detail-category">{course.category} · {course.level}</span>
              <h1>{course.title}</h1>
              <p className="store-detail-subtitle">{course.subtitle}</p>
              <div className="store-detail-facts">
                <span><BookOpen size={16} /> {course.lectureCount} {course.lectureCount === 1 ? "lesson" : "lessons"}</span>
                <span><Layers3 size={16} /> {course.modules.length} {course.modules.length === 1 ? "module" : "modules"}</span>
                <span><GraduationCap size={16} /> {course.language}</span>
              </div>
            </header>
            <aside className="store-detail-sidebar">
              <div className="store-detail-image">
                {course.imageUrl ? (
                  <Image
                    alt={`${course.title} course cover`}
                    fill
                    priority
                    sizes="(max-width: 900px) 100vw, 35vw"
                    src={course.imageUrl}
                    unoptimized
                  />
                ) : (
                  <div className="store-detail-image-placeholder">
                    <GraduationCap aria-hidden="true" size={42} />
                    <span>{course.category}</span>
                  </div>
                )}
              </div>
              <div className="store-enrollment-body">
                <CoursePrice course={course} detail />
                <CoursePurchaseButton
                  checkingEnrollment={learnerCourseAccess.isLoading}
                  course={course}
                  enrolled={learnerCourseAccess.courseIds.has(course.id)}
                  enrollmentError={learnerCourseAccess.error}
                  onNeedLogin={() => setAuthOpen(true)}
                  user={user}
                />
                {learnerCourseAccess.error ? (
                  <span className="store-checkout-note" role="alert">
                    Could not verify existing access. Refresh before enrolling.
                  </span>
                ) : (
                  <span className="store-checkout-note">
                    <LockKeyhole size={14} /> Secure one-time checkout
                  </span>
                )}
                <div className="store-enrollment-divider" />
                <h2>This course includes</h2>
                <ul className="store-includes-list">
                  <li><BookOpen size={16} /><span>{course.lectureCount} on-demand {course.lectureCount === 1 ? "lesson" : "lessons"}</span></li>
                  <li><CircleCheck size={16} /><span>{course.modules.length} organized {course.modules.length === 1 ? "module" : "modules"}</span></li>
                  <li><FileDown size={16} /><span>{resourceCount} downloadable resources</span></li>
                  <li><LockKeyhole size={16} /><span>2-year access</span></li>
                  {course.certificateEnabled && <li><Award size={16} /><span>Certificate after completing every lesson</span></li>}
                </ul>
              </div>
            </aside>
            <div className="store-detail-content">
              <section className="store-detail-section store-outcomes-section">
                <span className="store-section-kicker">YOUR LEARNING OUTCOMES</span>
                <h2>What you’ll learn</h2>
                <ul className="store-outcomes-list">
                  {course.learningOutcomes.map((item, index) => (
                    <li key={`${index}-${item}`}>
                      <CircleCheck size={18} />
                      <span>{item.replace(/^\s*[-*]\s+/, "")}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="store-detail-section store-curriculum-section">
                <div className="store-curriculum-heading">
                  <div>
                    <span className="store-section-kicker">STRUCTURED FOR PROGRESS</span>
                    <h2>Course curriculum</h2>
                    <p>
                      {course.modules.length} {course.modules.length === 1 ? "section" : "sections"} · {course.lectureCount} {course.lectureCount === 1 ? "lesson" : "lessons"}
                    </p>
                  </div>
                  {moduleGroups.length > 0 && (
                    <button
                      className="store-curriculum-expand"
                      onClick={toggleAllModules}
                      type="button"
                    >
                      {allModulesExpanded ? "Collapse all" : "Expand all"}
                    </button>
                  )}
                </div>
                {moduleGroups.length > 0 ? (
                  <div className="store-curriculum-list">
                    {moduleGroups.map(({ module, lectures, firstLessonNumber }, moduleIndex) => {
                      const expanded = expandedModuleIds.has(module.id);
                      const panelId = `course-module-panel-${moduleIndex}`;
                      const triggerId = `course-module-trigger-${moduleIndex}`;
                      return (
                        <section className="store-curriculum-module" key={module.id}>
                          <button
                            aria-controls={panelId}
                            aria-expanded={expanded}
                            className="store-curriculum-module-toggle"
                            id={triggerId}
                            onClick={() => toggleModule(module.id)}
                            type="button"
                          >
                            <ChevronDown aria-hidden="true" size={18} />
                            <span className="store-curriculum-module-name">{module.title}</span>
                            <span className="store-curriculum-module-count">
                              {lectures.length} {lectures.length === 1 ? "lesson" : "lessons"}
                            </span>
                          </button>
                          <div
                            aria-labelledby={triggerId}
                            className="store-curriculum-lessons"
                            hidden={!expanded}
                            id={panelId}
                          >
                              {lectures.length > 0 ? lectures.map((lecture, index) => (
                                <article className="store-curriculum-lesson" key={lecture.id}>
                                  <span className="store-curriculum-lesson-icon">
                                    <BookOpen size={15} />
                                  </span>
                                  <div>
                                    <h3>{firstLessonNumber + index}. {lecture.title}</h3>
                                    <p>{lecture.description}</p>
                                    <small className="store-curriculum-lesson-duration">
                                      {lecture.durationSeconds
                                        ? `Duration: ${formatLectureDuration(lecture.durationSeconds)}`
                                        : "Duration unavailable"}
                                    </small>
                                  </div>
                                  <span className="store-curriculum-lesson-access" title="Enroll to access this lesson">
                                    <LockKeyhole size={14} />
                                  </span>
                                </article>
                              )) : (
                                <p className="store-curriculum-empty">Lessons for this section are coming soon.</p>
                              )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <p className="store-curriculum-empty">Course sections are being prepared.</p>
                )}
              </section>

              {course.requirements.length > 0 && (
                <section className="store-detail-section">
                  <span className="store-section-kicker">BEFORE YOU BEGIN</span>
                  <h2>Requirements</h2>
                  <ul className="store-requirements">
                    {course.requirements.map((item, index) => (
                      <li key={`${index}-${item}`}>{item.replace(/^\s*[-*]\s+/, "")}</li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="store-detail-section store-description-section">
                <span className="store-section-kicker">ABOUT THIS COURSE</span>
                <h2>Course description</h2>
                <p>{course.description}</p>
              </section>
              <CourseReviewsSection
                courseId={course.id}
                onNeedLogin={() => setAuthOpen(true)}
                user={user}
              />
              <section className="store-detail-final-cta">
                <div>
                  <span className="store-section-kicker">YOUR NEXT STEP</span>
                  <h2>Ready to start learning?</h2>
                  <p>Get two years of access to every lesson and downloadable course resource.</p>
                </div>
                <div className="store-detail-final-action">
                  <CoursePrice course={course} />
                  <CoursePurchaseButton
                    checkingEnrollment={learnerCourseAccess.isLoading}
                    course={course}
                    enrolled={learnerCourseAccess.courseIds.has(course.id)}
                    enrollmentError={learnerCourseAccess.error}
                    onNeedLogin={() => setAuthOpen(true)}
                    user={user}
                  />
                </div>
              </section>
            </div>
          </div>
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

export type CourseDetail = StoreCourse & {
  id: string;
  slug?: string;
  lectureCount: number;
  requirements: string[];
  modules: { id: string; title: string }[];
  lectures: {
    id: string;
    moduleId: string;
    title: string;
    description: string;
    durationSeconds?: number;
    thumbnailUrl?: string;
    resources: { id: string; title: string }[];
  }[];
};

type CourseDetailData = {
  course: CourseDetail | null;
};
