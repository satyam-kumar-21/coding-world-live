export type ProgressLecture = {
  id: string;
  durationSeconds?: number;
};

export type CourseProgressSnapshot = {
  completedLectureIds: string[];
  watchedSecondsByLectureId: Record<string, number>;
  durationSecondsByLectureId: Record<string, number>;
  progressPercent: number;
};

export const lessonCompletionThreshold = 0.95;

export function isLessonComplete(watchedSeconds: number, durationSeconds: number) {
  return (
    durationSeconds > 0 &&
    watchedSeconds >= Math.ceil(durationSeconds * lessonCompletionThreshold)
  );
}

export function calculateCourseProgress(
  lectures: ProgressLecture[],
  watchedSecondsByLectureId: Record<string, number> = {},
  previouslyCompletedLectureIds: string[] = [],
): CourseProgressSnapshot {
  const knownDurations = lectures
    .map((lecture) => lecture.durationSeconds)
    .filter(
      (duration): duration is number =>
        typeof duration === "number" &&
        Number.isFinite(duration) &&
        duration > 0,
    );
  const estimatedDuration =
    knownDurations.length > 0
      ? Math.round(
          knownDurations.reduce((total, duration) => total + duration, 0) /
            knownDurations.length,
        )
      : 1;
  const completed = new Set(previouslyCompletedLectureIds);
  const watched: Record<string, number> = {};
  const durations: Record<string, number> = {};
  let totalDuration = 0;
  let totalWatched = 0;

  for (const lecture of lectures) {
    const configuredDuration = lecture.durationSeconds;
    const duration =
      typeof configuredDuration === "number" &&
      Number.isFinite(configuredDuration) &&
      configuredDuration > 0
        ? Math.round(configuredDuration)
        : estimatedDuration;
    const savedSeconds = watchedSecondsByLectureId[lecture.id];
    let watchedSeconds = Number.isFinite(savedSeconds)
      ? Math.max(0, Math.min(duration, Math.floor(savedSeconds)))
      : 0;
    const wasPreviouslyCompleted = completed.has(lecture.id);

    if (
      wasPreviouslyCompleted ||
      isLessonComplete(watchedSeconds, duration)
    ) {
      completed.add(lecture.id);
      watchedSeconds = duration;
    }

    durations[lecture.id] = duration;
    watched[lecture.id] = watchedSeconds;
    totalDuration += duration;
    totalWatched += watchedSeconds;
  }

  return {
    completedLectureIds: lectures
      .filter((lecture) => completed.has(lecture.id))
      .map((lecture) => lecture.id),
    watchedSecondsByLectureId: watched,
    durationSecondsByLectureId: durations,
    progressPercent:
      totalDuration > 0
        ? Math.round((totalWatched / totalDuration) * 100)
        : 0,
  };
}
