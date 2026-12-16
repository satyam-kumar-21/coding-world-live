"use client";

import { ArrowLeft, BookOpen, Download, GraduationCap, LockKeyhole, Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type LearnerCourse = {
  _id: string;
  slug?: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  price: string;
  currency?: string;
  priceAmountMinor?: number;
  modules: { id: string; title: string }[];
  lectures: LearnerLecture[];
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
          <div className="store-course-grid learner-course-grid">
            {courses.map((course) => <article className="store-course-card" key={course._id}>
              <div className="store-course-art"><span>{course.category}</span><strong>{course.title.slice(0, 1)}</strong></div>
              <div className="store-course-content"><div className="store-course-meta"><span>{course.level}</span><span>{course.lectures.length} lessons</span></div><h2 className="store-course-title">{course.title}</h2><p>{course.subtitle}</p><div className="learner-course-access">2-year access included</div><div className="store-course-bottom"><span>Ready when you are</span><Link className="learner-continue-link" href={`/learn/${course.slug ?? course._id}`}>Continue <BookOpen size={15} /></Link></div></div>
            </article>)}
          </div>
        )}
      </div>
    </section>
  );
}

export function CoursePlayer({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<LearnerCourse | null>(null);
  const [selectedLecture, setSelectedLecture] = useState<LearnerLecture | null>(null);
  const [videoStarted, setVideoStarted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/learner/courses/${encodeURIComponent(courseId)}`, { cache: "no-store" })
      .then((response) => getJson<{ course: LearnerCourse }>(response))
      .then((result) => {
        if (active) {
          setCourse(result.course);
          const firstLecture =
            result.course.modules
              .flatMap((module) =>
                result.course.lectures.filter(
                  (lecture) => lecture.moduleId === module.id,
                ),
              )[0] ??
            result.course.lectures[0] ??
            null;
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
  }, [courseId]);

  if (error) return <section className="learner-page"><div className="container"><p className="admin-inline-error" role="alert">{error}</p><Link className="store-back-link" href="/my-learning">Back to my learning</Link></div></section>;
  if (!course) return <section className="learner-page"><div className="container"><p className="store-loading">Loading your course…</p></div></section>;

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

  return (
    <section className="learner-page learner-player-page">
      <div className="container">
        <Link className="store-back-link" href="/my-learning"><ArrowLeft size={15} /> My learning</Link>
        <header className="learner-player-heading"><div><span className="eyebrow">{course.category} · {course.level}</span><h1>{course.title}</h1><p>{course.subtitle}</p></div><span className="learner-access-badge"><LockKeyhole size={14} /> Enrolled</span></header>
        <div className="learner-player-grid">
          <div className="learner-video-column">
            {selectedLecture ? (
              <>
                <div className="learner-video-frame">
                  {!selectedLecture.videoUrl ? (
                    <div className="store-empty">
                      <BookOpen size={24} />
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
                      <Image alt="" fill sizes="(max-width: 900px) 100vw, 65vw" src={selectedLecture.thumbnailUrl} unoptimized />
                      <span><Play fill="currentColor" size={20} /> Play lesson</span>
                    </button>
                  ) : (
                    <iframe allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={selectedLecture.videoUrl} title={selectedLecture.title} />
                  )}
                </div>
                <article className="learner-lesson-description"><span className="admin-kicker">CURRENT LESSON</span><h2>{selectedLecture.title}</h2>{selectedLecture.description && <p>{selectedLecture.description}</p>}</article>
                <section className="learner-resources"><span className="admin-kicker">LESSON RESOURCES</span>{selectedLecture.resources.length ? selectedLecture.resources.map((resource) => <a href={resource.url} key={resource.id} rel="noreferrer" target="_blank"><Download size={15} /><span><strong>{resource.title}</strong><small>{resource.fileName}</small></span></a>) : <p>No resources for this lesson.</p>}</section>
              </>
            ) : <div className="store-empty"><BookOpen size={24} /><strong>Lessons are being prepared</strong><span>Please check back soon.</span></div>}
          </div>
          <aside className="learner-lesson-list">
            <div>
              <span className="admin-kicker">COURSE CONTENT</span>
              <h2>{course.lectures.length} lessons</h2>
            </div>
            {moduleGroups.map(({ module, lectures, firstLessonNumber }) => {
              if (lectures.length === 0) return null;
              return (
                <section className="learner-module-group" key={module.id}>
                  <h3>{module.title}</h3>
                  {lectures.map((lecture, index) => (
                    <button
                      className={`learner-lesson-option${selectedLecture?.id === lecture.id ? " is-selected" : ""}`}
                      key={lecture.id}
                      onClick={() => {
                        setSelectedLecture(lecture);
                        setVideoStarted(false);
                      }}
                      type="button"
                    >
                      <span>{String(firstLessonNumber + index).padStart(2, "0")}</span>
                      <strong>{lecture.title}</strong>
                    </button>
                  ))}
                </section>
              );
            })}
          </aside>
        </div>
      </div>
    </section>
  );
}
