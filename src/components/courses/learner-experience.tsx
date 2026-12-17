"use client";

import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  CircleCheck,
  Download,
  Eye,
  GraduationCap,
  Play,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Player, TimeUpdate } from "player.js";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { calculateCourseProgress } from "@/lib/course-progress";

type LearnerCourse = {
  _id: string;
  slug?: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl?: string;
  category: string;
  level: string;
  price: string;
  currency?: string;
  priceAmountMinor?: number;
  modules: { id: string; title: string }[];
  lectures: LearnerLecture[];
  certificateEnabled?: boolean;
  completedLectureIds?: string[];
  watchedSecondsByLectureId?: Record<string, number>;
  durationSecondsByLectureId?: Record<string, number>;
  progressPercent?: number;
  certificateAvailable?: boolean;
  certificateId?: string;
  certificateIssuedAt?: string;
  learnerName?: string;
};

type LearnerLecture = {
  id: string;
  moduleId: string;
  title: string;
  description?: string;
  durationSeconds?: number;
  videoUrl?: string;
  thumbnailUrl?: string;
  resources: { id: string; title: string; fileName: string; url: string }[];
};

type PreviewProgressData = {
  watchedSecondsByLectureId: Record<string, number>;
  completedLectureIds: string[];
  durationSecondsByLectureId: Record<string, number>;
};

type ObservedTimeUpdate = TimeUpdate & { receivedAt: number };
type PlayerJs = (typeof import("player.js"))["default"];
type BunnyPlayerHandlers = {
  onTimeUpdate: (time: ObservedTimeUpdate) => void;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
  onTrackingError: () => void;
};

function attachBunnyPlayer(
  playerLibrary: PlayerJs,
  iframe: HTMLIFrameElement,
  handlers: { current: BunnyPlayerHandlers },
) {
  let messageListener: EventListener = () => {};
  const addEvent = playerLibrary.addEvent;
  playerLibrary.addEvent = (target, type, handler) =>
    addEvent(target, type, (messageListener = handler));
  let player: Player;
  try {
    player = new playerLibrary.Player(iframe);
  } finally {
    playerLibrary.addEvent = addEvent;
  }

  player.on("timeupdate", (time) =>
    handlers.current.onTimeUpdate({
      ...time,
      receivedAt: performance.now(),
    }),
  );
  player.on("play", () => handlers.current.onPlay());
  player.on("pause", () => handlers.current.onPause());
  player.on("ended", () => handlers.current.onEnded());

  return () => window.removeEventListener("message", messageListener);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBunnyStreamPlayer(videoUrl: string) {
  try {
    const url = new URL(videoUrl);
    return (
      (url.hostname === "iframe.mediadelivery.net" ||
        url.hostname === "player.mediadelivery.net") &&
      /^\/embed\/[^/]+\/[^/]+/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function BunnyLessonPlayer({
  src,
  title,
  onTimeUpdate,
  onPlay,
  onPause,
  onEnded,
  onTrackingError,
}: {
  src: string;
  title: string;
  onTimeUpdate: (time: ObservedTimeUpdate) => void;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
  onTrackingError: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [playerLibrary, setPlayerLibrary] = useState<PlayerJs | null>(null);
  const [playerLoadFailed, setPlayerLoadFailed] = useState(false);
  const handlersRef = useRef({
    onTimeUpdate,
    onPlay,
    onPause,
    onEnded,
    onTrackingError,
  });

  useEffect(() => {
    handlersRef.current = {
      onTimeUpdate,
      onPlay,
      onPause,
      onEnded,
      onTrackingError,
    };
  });

  useEffect(() => {
    let cancelled = false;
    import("player.js")
      .then(({ default: loadedPlayerLibrary }) => {
        if (!cancelled) setPlayerLibrary(loadedPlayerLibrary);
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerLoadFailed(true);
          handlersRef.current.onTrackingError();
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!playerLibrary) return;
    const iframe = iframeRef.current;
    if (!iframe) return;
    return attachBunnyPlayer(playerLibrary, iframe, handlersRef);
  }, [playerLibrary, src]);

  if (!playerLibrary && !playerLoadFailed) {
    return (
      <div aria-label="Preparing video player" className="course-player-video-empty" role="status">
        <Play size={24} />
        <strong>Preparing your lesson</strong>
        <span>The video player is loading.</span>
      </div>
    );
  }

  return (
    <iframe
      allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
      allowFullScreen
      ref={iframeRef}
      referrerPolicy="strict-origin-when-cross-origin"
      src={src}
      title={title}
    />
  );
}

async function getJson<T>(response: Response): Promise<T> {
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

function formatLessonDuration(seconds?: number) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 1) return "Video lesson";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function LearnerLibrary() {
  const [courses, setCourses] = useState<LearnerCourse[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/learner/courses", { cache: "no-store" })
      .then((response) => getJson<{ courses: LearnerCourse[] }>(response))
      .then((result) => {
        if (active) setCourses(result.courses);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load your courses.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="learner-page">
      <div className="container">
        <Link className="store-back-link" href="/courses"><ArrowLeft size={15} /> Browse courses</Link>
        <header className="learner-page-heading"><span className="eyebrow">YOUR LEARNING SPACE</span><h1>My learning</h1><p>Pick up where you left off and continue building your skills.</p></header>
        {error && <p className="admin-inline-error" role="alert">{error}</p>}
        {loading ? <p className="store-loading">Loading your library…</p> : error && courses.length === 0 ? (
          <div className="store-empty"><GraduationCap size={24} /><strong>Your library could not be loaded</strong><span>Sign in from the site header and reload to view your enrolled courses.</span></div>
        ) : courses.length === 0 ? (
          <div className="store-empty"><GraduationCap size={24} /><strong>Your learning journey starts here</strong><span>Enrolled courses will appear in this library.</span><Link className="button" href="/courses">Explore courses</Link></div>
        ) : (
          <>
            <section aria-labelledby="learner-certificates-heading" className="learner-certificates">
              <div className="learner-certificates-heading">
                <div>
                  <span className="eyebrow">YOUR ACHIEVEMENTS</span>
                  <h2 id="learner-certificates-heading">Certificates</h2>
                </div>
                <span>{courses.filter((course) => course.certificateAvailable).length} earned</span>
              </div>
              {courses.some((course) => course.certificateAvailable) ? (
                <div className="learner-certificate-grid">
                  {courses.filter((course) => course.certificateAvailable).map((course) => (
                    <article className="learner-certificate-card" key={course._id}>
                      <div className="learner-certificate-seal"><GraduationCap size={22} /></div>
                      <span className="learner-certificate-kicker">CERTIFICATE OF COMPLETION</span>
                      <h3>{course.title}</h3>
                      <p className="learner-certificate-recipient">Awarded to <strong>{course.learnerName}</strong></p>
                      <p>Successfully completed all {course.lectures.length} lessons.</p>
                      <div className="learner-certificate-meta">
                        <span>Certificate ID <strong>{course.certificateId}</strong></span>
                        {course.certificateIssuedAt && (
                          <span>Issued {new Date(course.certificateIssuedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      <button className="learner-certificate-print" onClick={() => window.print()} type="button">
                        Print certificate
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="learner-certificates-empty-state">
                  <span className="learner-certificates-empty-icon">
                    <Award aria-hidden="true" size={20} />
                  </span>
                  <div>
                    <strong>
                      {courses.some((course) => course.certificateEnabled)
                        ? "Your first certificate is within reach"
                        : "No certificates available yet"}
                    </strong>
                    <p className="learner-certificates-empty">
                      {courses.some((course) => course.certificateEnabled)
                        ? "Complete every lesson in a certificate-enabled course to earn your certificate."
                        : "Certificates will appear here when they are enabled for one of your courses."}
                    </p>
                  </div>
                </div>
              )}
            </section>
            <div className="learner-courses-heading">
              <h2>My courses</h2>
              <span>{courses.length} {courses.length === 1 ? "course" : "courses"}</span>
            </div>
            <div className="store-course-grid learner-course-grid">
              {courses.map((course) => <article className="store-course-card" key={course._id}>
                <div className="store-course-art">
                  {course.imageUrl && (
                    <Image
                      alt={`${course.title} course cover`}
                      className="store-course-image"
                      fill
                      sizes="(max-width: 620px) 100vw, 320px"
                      src={course.imageUrl}
                      unoptimized
                    />
                  )}
                  <span>{course.category}</span>
                  {!course.imageUrl && (
                    <div className="learner-course-art-placeholder">
                      <BookOpen aria-hidden="true" size={28} />
                      <strong>Course cover</strong>
                    </div>
                  )}
                </div>
                <div className="store-course-content">
                  <div className="store-course-meta"><span>{course.level}</span><span>{course.lectures.length} lessons</span></div>
                  <h2 className="store-course-title">{course.title}</h2><p>{course.subtitle}</p>
                  <div className="learner-course-progress">
                    <div><span>Course progress</span><strong>{course.progressPercent ?? 0}%</strong></div>
                    <progress aria-label={`${course.title} progress`} max={100} value={course.progressPercent ?? 0} />
                  </div>
                  <div className="learner-course-access">2-year access included</div>
                  <div className="store-course-bottom"><span>Ready when you are</span><Link className="learner-continue-link" href={`/learn/${course.slug ?? course._id}`}>Continue <BookOpen size={15} /></Link></div>
                </div>
              </article>)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function readPreviewProgress(courseId: string): PreviewProgressData {
  const saved = window.localStorage.getItem(
    `coding-world-course-preview:${courseId}`,
  );
  if (!saved) {
    return {
      watchedSecondsByLectureId: {},
      completedLectureIds: [],
      durationSecondsByLectureId: {},
    };
  }
  const parsed: unknown = JSON.parse(saved);
  if (!isRecord(parsed)) {
    throw new Error("Saved preview progress is invalid.");
  }
  const watchedValue = parsed.watchedSecondsByLectureId;
  const watchedSecondsByLectureId: Record<string, number> = {};
  if (isRecord(watchedValue)) {
    for (const [lectureId, seconds] of Object.entries(watchedValue)) {
      if (typeof seconds === "number" && Number.isSafeInteger(seconds) && seconds >= 0) {
        watchedSecondsByLectureId[lectureId] = seconds;
      }
    }
  }
  const durationValue = parsed.durationSecondsByLectureId;
  const durationSecondsByLectureId: Record<string, number> = {};
  if (isRecord(durationValue)) {
    for (const [lectureId, seconds] of Object.entries(durationValue)) {
      if (typeof seconds === "number" && Number.isSafeInteger(seconds) && seconds > 0) {
        durationSecondsByLectureId[lectureId] = seconds;
      }
    }
  }
  const completedValue = parsed.completedLectureIds;
  const completedLectureIds = Array.isArray(completedValue)
    ? completedValue.filter((lectureId): lectureId is string => typeof lectureId === "string")
    : [];
  return {
    watchedSecondsByLectureId,
    completedLectureIds,
    durationSecondsByLectureId,
  };
}

export function CoursePlayer({
  courseId,
  adminPreview = false,
}: {
  courseId: string;
  adminPreview?: boolean;
}) {
  const [course, setCourse] = useState<LearnerCourse | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LearnerLecture | null>(null);
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [activeTab, setActiveTab] = useState<"overview" | "resources" | "about">(
    "overview",
  );
  const [videoStarted, setVideoStarted] = useState(false);
  const [error, setError] = useState("");
  const [progressError, setProgressError] = useState("");
  const [progressPending, setProgressPending] = useState(false);
  const playbackRef = useRef({
    lectureId: "",
    lastPosition: null as number | null,
    lastUpdateAt: 0,
    watchedSeconds: 0,
    durationSeconds: 0,
    lastSavedSeconds: 0,
  });
  const progressSaveInFlightRef = useRef(false);
  const pendingWatchProgressRef = useRef(
    new Map<
      string,
      {
        lecture: LearnerLecture;
        watchedSeconds: number;
        videoDurationSeconds: number;
      }
    >(),
  );

  useEffect(() => {
    let active = true;
    fetch(
      adminPreview
        ? `/api/admin/courses/${encodeURIComponent(courseId)}/preview`
        : `/api/learner/courses/${encodeURIComponent(courseId)}`,
      { cache: "no-store" },
    )
      .then((response) => getJson<{ course: LearnerCourse }>(response))
      .then((result) => {
        if (active) {
          let loadedCourse = result.course;
          if (adminPreview) {
            try {
              const saved = readPreviewProgress(courseId);
              const lectures = result.course.lectures.map((lecture) => ({
                ...lecture,
                ...(!lecture.durationSeconds &&
                saved.durationSecondsByLectureId[lecture.id]
                  ? {
                      durationSeconds:
                        saved.durationSecondsByLectureId[lecture.id],
                    }
                  : {}),
              }));
              loadedCourse = {
                ...result.course,
                lectures,
                ...calculateCourseProgress(
                  lectures,
                  saved.watchedSecondsByLectureId,
                  saved.completedLectureIds,
                ),
              };
            } catch (cause) {
              setProgressError(
                cause instanceof Error
                  ? cause.message
                  : "Saved preview progress could not be loaded.",
              );
            }
          }
          setCourse(loadedCourse);
          setExpandedModuleIds(
            new Set(loadedCourse.modules.slice(0, 1).map((module) => module.id)),
          );
          const firstLecture =
            loadedCourse.modules
              .flatMap((module) =>
                loadedCourse.lectures.filter(
                  (lecture) => lecture.moduleId === module.id,
                ),
              )[0] ??
            loadedCourse.lectures[0] ??
            null;
          playbackRef.current = {
            lectureId: firstLecture?.id ?? "",
            lastPosition: null,
            lastUpdateAt: 0,
            watchedSeconds: firstLecture
              ? loadedCourse.watchedSecondsByLectureId?.[firstLecture.id] ?? 0
              : 0,
            durationSeconds: firstLecture?.durationSeconds ?? 0,
            lastSavedSeconds: firstLecture
              ? loadedCourse.watchedSecondsByLectureId?.[firstLecture.id] ?? 0
              : 0,
          };
          setSelectedLecture(firstLecture);
          setVideoStarted(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load this course.");
      });
    return () => {
      active = false;
    };
  }, [adminPreview, courseId]);

  async function saveWatchedProgress(
    lecture: LearnerLecture,
    watchedSeconds: number,
    videoDurationSeconds: number,
  ) {
    if (!course) return false;
    if (adminPreview) {
      const duration = Math.round(videoDurationSeconds);
      const lectures = course.lectures.map((item) =>
        item.id === lecture.id && !item.durationSeconds
          ? { ...item, durationSeconds: duration }
          : item,
      );
      const watchedSecondsByLectureId = {
        ...course.watchedSecondsByLectureId,
        [lecture.id]: Math.max(
          course.watchedSecondsByLectureId?.[lecture.id] ?? 0,
          Math.min(duration, Math.floor(watchedSeconds)),
        ),
      };
      const progress = calculateCourseProgress(
        lectures,
        watchedSecondsByLectureId,
        course.completedLectureIds,
      );
      const nextCourse = { ...course, lectures, ...progress };
      setCourse(nextCourse);
      try {
        window.localStorage.setItem(
          `coding-world-course-preview:${courseId}`,
          JSON.stringify({
            watchedSecondsByLectureId: progress.watchedSecondsByLectureId,
            completedLectureIds: progress.completedLectureIds,
            durationSecondsByLectureId: lectures.reduce<
              Record<string, number>
            >((durations, item) => {
              if (item.durationSeconds) {
                durations[item.id] = item.durationSeconds;
              }
              return durations;
            }, {}),
          }),
        );
        setProgressError("");
        return true;
      } catch {
        setProgressError("Preview progress is visible now but could not be saved in this browser.");
        return false;
      }
    }

    try {
      const response = await fetch(
        `/api/learner/courses/${encodeURIComponent(courseId)}/progress`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lectureId: lecture.id,
            watchedSeconds: Math.floor(watchedSeconds),
            videoDurationSeconds: Math.round(videoDurationSeconds),
          }),
        },
      );
      const result = await getJson<{
        progress: Pick<
          LearnerCourse,
          | "completedLectureIds"
          | "watchedSecondsByLectureId"
          | "durationSecondsByLectureId"
          | "progressPercent"
          | "certificateAvailable"
          | "certificateId"
          | "certificateIssuedAt"
        >;
      }>(response);
      setCourse((current) =>
        current ? { ...current, ...result.progress } : current,
      );
      setProgressError("");
      return true;
    } catch (cause) {
      setProgressError(
        cause instanceof Error
          ? cause.message
          : "Could not save your lesson progress.",
      );
      return false;
    }
  }

  function flushPendingWatchProgress() {
    if (progressSaveInFlightRef.current) return;
    const next = pendingWatchProgressRef.current.entries().next();
    if (next.done) return;
    const [lectureId, pending] = next.value;
    pendingWatchProgressRef.current.delete(lectureId);
    progressSaveInFlightRef.current = true;
    void saveWatchedProgress(
      pending.lecture,
      pending.watchedSeconds,
      pending.videoDurationSeconds,
    )
      .then((saved) => {
        if (saved && playbackRef.current.lectureId === lectureId) {
          playbackRef.current.lastSavedSeconds = Math.max(
            playbackRef.current.lastSavedSeconds,
            pending.watchedSeconds,
          );
        }
      })
      .finally(() => {
        progressSaveInFlightRef.current = false;
        flushPendingWatchProgress();
      });
  }

  function persistObservedProgress(lecture: LearnerLecture, force = false) {
    const playback = playbackRef.current;
    const duration = playback.durationSeconds || lecture.durationSeconds || 0;
    const watched = Math.floor(playback.watchedSeconds);
    if (
      playback.lectureId !== lecture.id ||
      duration < 1 ||
      watched <= playback.lastSavedSeconds ||
      (!force && watched - playback.lastSavedSeconds < 5)
    ) {
      return;
    }
    const pending = pendingWatchProgressRef.current.get(lecture.id);
    if (!pending || watched > pending.watchedSeconds) {
      pendingWatchProgressRef.current.set(lecture.id, {
        lecture,
        watchedSeconds: watched,
        videoDurationSeconds: duration,
      });
    }
    flushPendingWatchProgress();
  }

  function handleVideoTimeUpdate(
    lecture: LearnerLecture,
    time: ObservedTimeUpdate,
  ) {
    if (
      !Number.isFinite(time.seconds) ||
      !Number.isFinite(time.duration) ||
      time.seconds < 0 ||
      time.duration < 1
    ) {
      return;
    }
    const playback = playbackRef.current;
    if (playback.lectureId !== lecture.id) return;
    const now = time.receivedAt;
    const duration = Math.round(time.duration);
    if (playback.lastPosition !== null) {
      const positionDelta = time.seconds - playback.lastPosition;
      const elapsedSeconds = Math.max(0, (now - playback.lastUpdateAt) / 1000);
      const maximumCreditableDelta = Math.min(
        5,
        Math.max(2, elapsedSeconds * 2.5 + 1),
      );
      if (positionDelta > 0 && positionDelta <= maximumCreditableDelta) {
        playback.watchedSeconds = Math.min(
          duration,
          playback.watchedSeconds + positionDelta,
        );
      }
    }
    playback.lastPosition = time.seconds;
    playback.lastUpdateAt = now;
    playback.durationSeconds = duration;
    persistObservedProgress(lecture);
  }

  function selectLecture(lecture: LearnerLecture) {
    if (selectedLecture) persistObservedProgress(selectedLecture, true);
    const watchedSeconds =
      course?.watchedSecondsByLectureId?.[lecture.id] ?? 0;
    playbackRef.current = {
      lectureId: lecture.id,
      lastPosition: null,
      lastUpdateAt: 0,
      watchedSeconds,
      durationSeconds: lecture.durationSeconds ?? 0,
      lastSavedSeconds: watchedSeconds,
    };
    setSelectedLecture(lecture);
    setVideoStarted(false);
  }

  function handleVideoPlay(lecture: LearnerLecture) {
    if (playbackRef.current.lectureId !== lecture.id) return;
    playbackRef.current.lastPosition = null;
    playbackRef.current.lastUpdateAt = 0;
  }

  function handleVideoPause(lecture: LearnerLecture) {
    persistObservedProgress(lecture, true);
  }

  function handleVideoEnded(lecture: LearnerLecture) {
    void markLectureComplete(lecture.id);
  }

  async function markLectureComplete(lectureId: string) {
    if (!course) return;
    setProgressPending(true);
    setProgressError("");
    try {
      if (adminPreview) {
        const lecture = course.lectures.find((item) => item.id === lectureId);
        if (!lecture) throw new Error("This lesson is unavailable.");
        const duration =
          lecture.durationSeconds ??
          course.durationSecondsByLectureId?.[lecture.id] ??
          (playbackRef.current.lectureId === lecture.id
            ? playbackRef.current.durationSeconds
            : 0);
        if (duration < 1) {
          throw new Error("Video duration is not available yet.");
        }
        await saveWatchedProgress(lecture, duration, duration);
        return;
      }
      const response = await fetch(
        `/api/learner/courses/${encodeURIComponent(courseId)}/progress`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lectureId }),
        },
      );
      const result = await getJson<{
        progress: Pick<
          LearnerCourse,
          | "completedLectureIds"
          | "watchedSecondsByLectureId"
          | "durationSecondsByLectureId"
          | "progressPercent"
          | "certificateAvailable"
          | "certificateId"
          | "certificateIssuedAt"
        >;
      }>(response);
      setCourse((current) =>
        current ? { ...current, ...result.progress } : current,
      );
    } catch (cause) {
      setProgressError(cause instanceof Error ? cause.message : "Could not save your lesson progress.");
    } finally {
      setProgressPending(false);
    }
  }

  if (error) {
    return (
      <section className="course-player-state">
        <p className="course-player-error" role="alert">{error}</p>
        <Link href={adminPreview ? "/admin/courses" : "/my-learning"}>
          {adminPreview ? "Back to courses" : "Back to my learning"}
        </Link>
      </section>
    );
  }
  if (!course) {
    return (
      <section className="course-player-state">
        <p>Loading your course…</p>
      </section>
    );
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
  const completedCount = course.completedLectureIds?.length ?? 0;
  const completedPercent = course.progressPercent ?? 0;

  return (
    <div className="course-player-app">
      <header className="course-player-topbar">
        <div className="course-player-topbar-leading">
          <Link
            aria-label={adminPreview ? "Back to course studio" : "Back to My learning"}
            className="course-player-back"
            href={adminPreview ? "/admin/courses" : "/my-learning"}
          >
            <ArrowLeft size={19} />
          </Link>
          <Logo light />
          <span aria-hidden="true" className="course-player-topbar-divider" />
          <div className="course-player-heading">
            <span>{course.title}</span>
            <small>{selectedLecture?.title ?? "Course content"}</small>
          </div>
        </div>
        <div className="course-player-topbar-actions">
          {adminPreview ? (
            <span className="course-player-preview-badge"><Eye size={15} /> Student preview</span>
          ) : (
            <span className="course-player-topbar-progress">{completedPercent}% complete</span>
          )}
          {course.certificateEnabled && (
            course.certificateAvailable && !adminPreview ? (
              <Link className="course-player-certificate-action" href="/my-learning#learner-certificates-heading">
                <Award size={17} /> Get course certificate
              </Link>
            ) : (
              <span className="course-player-certificate-action is-locked">
                <Award size={17} /> Certificate at 100%
              </span>
            )
          )}
        </div>
      </header>

      <main className="course-player-workspace">
        <div className="course-player-main">
          <div className="course-player-video-stage">
            {selectedLecture ? (
              <div className="course-player-video-frame">
                {!selectedLecture.videoUrl ? (
                  <div className="course-player-video-empty">
                    <BookOpen size={28} />
                    <strong>{selectedLecture.title}</strong>
                    <span>The lecture video has not been added yet.</span>
                  </div>
                ) : selectedLecture.thumbnailUrl && !videoStarted ? (
                  <button
                    aria-label={`Play ${selectedLecture.title}`}
                    className="learner-video-poster"
                    onClick={() => setVideoStarted(true)}
                    type="button"
                  >
                    <Image alt="" fill sizes="(max-width: 900px) 100vw, 75vw" src={selectedLecture.thumbnailUrl} unoptimized />
                    <span><Play fill="currentColor" size={22} /> Play lesson</span>
                  </button>
                ) : isBunnyStreamPlayer(selectedLecture.videoUrl) ? (
                  <BunnyLessonPlayer
                    key={selectedLecture.id}
                    onEnded={() => handleVideoEnded(selectedLecture)}
                    onPause={() => handleVideoPause(selectedLecture)}
                    onPlay={() => handleVideoPlay(selectedLecture)}
                    onTrackingError={() =>
                      setProgressError(
                        "Automatic progress tracking could not start. You can still mark this lesson complete.",
                      )
                    }
                    onTimeUpdate={(time) =>
                      handleVideoTimeUpdate(selectedLecture, time)
                    }
                    src={selectedLecture.videoUrl}
                    title={selectedLecture.title}
                  />
                ) : (
                  <iframe
                    key={selectedLecture.id}
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    src={selectedLecture.videoUrl}
                    title={selectedLecture.title}
                  />
                )}
              </div>
            ) : (
              <div className="course-player-video-empty">
                <BookOpen size={28} />
                <strong>Lessons are being prepared</strong>
                <span>Please check back soon.</span>
              </div>
            )}
          </div>

          <div className="course-player-below-video">
            <nav aria-label="Lesson information" className="course-player-tabs" role="tablist">
              <button
                aria-selected={activeTab === "overview"}
                className={activeTab === "overview" ? "is-active" : ""}
                onClick={() => setActiveTab("overview")}
                role="tab"
                type="button"
              >
                Overview
              </button>
              <button
                aria-selected={activeTab === "resources"}
                className={activeTab === "resources" ? "is-active" : ""}
                onClick={() => setActiveTab("resources")}
                role="tab"
                type="button"
              >
                Resources{selectedLecture?.resources.length ? ` (${selectedLecture.resources.length})` : ""}
              </button>
              <button
                aria-selected={activeTab === "about"}
                className={activeTab === "about" ? "is-active" : ""}
                onClick={() => setActiveTab("about")}
                role="tab"
                type="button"
              >
                About this course
              </button>
            </nav>

            <section aria-live="polite" className="course-player-tab-content">
              {activeTab === "overview" && selectedLecture && (
                <article className="course-player-overview">
                  <div className="course-player-overview-heading">
                    <div>
                      <span>{course.category} · {course.level}</span>
                      <h1>{selectedLecture.title}</h1>
                    </div>
                    {!adminPreview && (
                      <button
                        className={`course-player-complete-button${course.completedLectureIds?.includes(selectedLecture.id) ? " is-complete" : ""}`}
                        disabled={progressPending || course.completedLectureIds?.includes(selectedLecture.id)}
                        onClick={() => void markLectureComplete(selectedLecture.id)}
                        type="button"
                      >
                        <CircleCheck size={17} />
                        {course.completedLectureIds?.includes(selectedLecture.id)
                          ? "Completed"
                          : progressPending
                            ? "Saving…"
                            : "Mark complete"}
                      </button>
                    )}
                  </div>
                  {selectedLecture.description && <p>{selectedLecture.description}</p>}
                  {progressError && <p className="course-player-error" role="alert">{progressError}</p>}
                  {!adminPreview && course.certificateAvailable && (
                    <p className="course-player-success"><CircleCheck size={16} /> You’ve completed this course. Your certificate is ready in My learning.</p>
                  )}
                </article>
              )}
              {activeTab === "resources" && (
                <section className="course-player-resources">
                  {selectedLecture?.resources.length ? selectedLecture.resources.map((resource) => (
                    <a href={resource.url} key={resource.id} rel="noreferrer" target="_blank">
                      <Download size={18} />
                      <span><strong>{resource.title}</strong><small>{resource.fileName}</small></span>
                    </a>
                  )) : <p>No resources are attached to this lesson.</p>}
                </section>
              )}
              {activeTab === "about" && (
                <article className="course-player-overview">
                  <span>{course.category} · {course.level} · {course.lectures.length} lessons</span>
                  <h2>{course.title}</h2>
                  <p>{course.description}</p>
                </article>
              )}
            </section>
          </div>
        </div>

        <aside aria-label="Course content" className="course-player-sidebar">
          <header className="course-player-sidebar-header">
            <div>
              <h2>Course content</h2>
              <p>{completedCount} / {course.lectures.length} lessons completed</p>
            </div>
            <span className="course-player-progress-number">{completedPercent}%</span>
          </header>
          <div className="course-player-sidebar-progress">
            <progress aria-label="Course completion" max={100} value={completedPercent} />
          </div>
          <div className="course-player-sections">
            {moduleGroups.map(({ module, lectures, firstLessonNumber }, moduleIndex) => {
              if (!lectures.length) return null;
              const isExpanded = expandedModuleIds.has(module.id);
              const moduleCompleted = lectures.filter((lecture) =>
                course.completedLectureIds?.includes(lecture.id),
              ).length;
              return (
                <section className="course-player-section" key={module.id}>
                  <button
                    aria-expanded={isExpanded}
                    className="course-player-section-toggle"
                    onClick={() => setExpandedModuleIds((current) => {
                      const next = new Set(current);
                      if (next.has(module.id)) next.delete(module.id);
                      else next.add(module.id);
                      return next;
                    })}
                    type="button"
                  >
                    <ChevronDown className={isExpanded ? "is-expanded" : ""} size={17} />
                    <span>
                      <strong>Section {moduleIndex + 1}: {module.title}</strong>
                      <small>{moduleCompleted} / {lectures.length} lessons</small>
                    </span>
                  </button>
                  {isExpanded && (
                    <div className="course-player-lesson-list">
                      {lectures.map((lecture, index) => {
                        const isComplete = course.completedLectureIds?.includes(lecture.id) ?? false;
                        const isSelected = selectedLecture?.id === lecture.id;
                        return (
                          <div className={`course-player-lesson${isSelected ? " is-selected" : ""}`} key={lecture.id}>
                            <button
                              aria-current={isSelected ? "true" : undefined}
                              className="course-player-lesson-select"
                              onClick={() => selectLecture(lecture)}
                              type="button"
                            >
                              <span className="course-player-lesson-number">
                                {String(firstLessonNumber + index).padStart(2, "0")}
                              </span>
                              <span className="course-player-lesson-label">
                                <strong>{lecture.title}</strong>
                                <small><Play size={11} /> {formatLessonDuration(lecture.durationSeconds)}</small>
                              </span>
                            </button>
                            <button
                              aria-label={isComplete ? `${lecture.title} completed` : `Mark ${lecture.title} complete`}
                              className={`course-player-lesson-check${isComplete ? " is-complete" : ""}`}
                              disabled={progressPending || isComplete}
                              onClick={() => void markLectureComplete(lecture.id)}
                              title={adminPreview ? "Completion is saved in this browser preview" : undefined}
                              type="button"
                            >
                              {isComplete ? <Check size={15} /> : <span />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
          {course.certificateEnabled && (
            <div className="course-player-sidebar-certificate">
              <Award size={17} />
              <span>{course.certificateAvailable ? "Certificate earned" : "Certificate awarded at 100% completion"}</span>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
