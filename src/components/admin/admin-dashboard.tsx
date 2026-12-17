"use client";

import { ArrowLeft, BookOpen, Eye, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import * as tus from "tus-js-client";
import { CourseReviewsManager } from "@/components/admin/course-reviews-manager";
import {
  parseJsonResponse,
  readJsonResponse as readJson,
} from "@/lib/client-response";

type Lecture = {
  id: string;
  moduleId: string;
  title: string;
  description?: string;
  durationSeconds?: number;
  videoId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  status: "active" | "inactive";
  resources: { id: string; title: string; fileName: string; url: string }[];
};

type CourseModule = {
  id: string;
  title: string;
  createdAt: string;
};

type Course = {
  _id: string;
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
  imageUrl?: string;
  certificateEnabled: boolean;
  requirements: string[];
  learningOutcomes: string[];
  status: "active" | "inactive";
  modules: CourseModule[];
  lectures: Lecture[];
};

type CourseFormFields = {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  language: string;
  priceAmount: string;
  listPriceAmount: string;
  discountReason: string;
  currency: string;
  imageUrl: string;
  certificateEnabled: boolean;
  requirements: string;
  learningOutcomes: string;
};

function courseToFormFields(course: Course): CourseFormFields {
  const priceFromLabel = Number.parseFloat(course.price);
  const priceAmount =
    typeof course.priceAmountMinor === "number"
      ? course.priceAmountMinor / 100
      : Number.isFinite(priceFromLabel)
        ? priceFromLabel
        : 499;
  const currency =
    course.currency && ["INR", "USD", "EUR", "GBP"].includes(course.currency)
      ? course.currency
      : "INR";
  const listPriceAmount =
    typeof course.listPriceAmountMinor === "number"
      ? course.listPriceAmountMinor / 100
      : priceAmount;
  return {
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    category: course.category,
    level: course.level,
    language: course.language,
    priceAmount: priceAmount.toFixed(2),
    listPriceAmount: listPriceAmount.toFixed(2),
    discountReason: course.discountReason ?? "",
    currency,
    imageUrl: course.imageUrl ?? "",
    certificateEnabled: course.certificateEnabled ?? false,
    requirements: course.requirements.join("\n"),
    learningOutcomes: course.learningOutcomes.join("\n"),
  };
}

function discountSummary(price: string, listPrice: string, currency: string) {
  const amount = Number(price);
  const listAmount = Number(listPrice);
  if (
    !Number.isFinite(amount) ||
    !Number.isFinite(listAmount) ||
    amount <= 0 ||
    listAmount <= amount
  ) {
    return "";
  }
  const savedAmount = listAmount - amount;
  const percent = Math.round((savedAmount / listAmount) * 100);
  const formattedSavings = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(savedAmount);
  return `Automatic discount: ${formattedSavings} off (${percent}% off).`;
}

type UploadedVideo = { videoId: string; videoUrl: string };
type VideoUploadSession = UploadedVideo & {
  upload: {
    libraryId: string;
    expirationTime: number;
    signature: string;
  };
};
type UploadedThumbnail = { thumbnailUrl: string };
type UploadedResource = {
  id: string;
  title: string;
  fileName: string;
  url: string;
};
type UploadProgressCallback = (percentage: number | null) => void;

const thumbnailTypes: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
};

function thumbnailError(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!thumbnailTypes[file.type]?.includes(extension ?? "")) {
    return "Choose a JPG, PNG, or WebP thumbnail image.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "Thumbnail images must be 5 MB or smaller.";
  }
  return "";
}

function getVideoDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : undefined;
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    video.src = url;
  });
}

function uploadFile<T>(
  url: string,
  file: File,
  onProgress: UploadProgressCallback,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.withCredentials = true;
    request.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream",
    );
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.upload.onload = () => onProgress(null);
    request.onload = () => {
      try {
        resolve(
          parseJsonResponse<T>(
            request.responseText,
            request.status,
            request.statusText,
          ),
        );
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => {
      reject(new Error("A network error interrupted the file upload."));
    };
    request.onabort = () => {
      reject(new Error("The file upload was interrupted."));
    };
    request.send(file);
  });
}

async function uploadThumbnail(
  file: File,
  scope: "course" | "lecture",
  onProgress: UploadProgressCallback,
): Promise<string> {
  const result = await uploadFile<UploadedThumbnail>(
    `/api/admin/upload/thumbnail?scope=${scope}&fileName=${encodeURIComponent(file.name)}`,
    file,
    onProgress,
  );
  return result.thumbnailUrl;
}

async function uploadVideo(
  file: File,
  title: string,
  onProgress: UploadProgressCallback,
): Promise<UploadedVideo> {
  const response = await fetch("/api/admin/upload/video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, fileType: file.type || "video/mp4" }),
  });
  const session = await readJson<VideoUploadSession>(response);
  const fileType = file.type || "video/mp4";

  try {
    await new Promise<void>((resolve, reject) => {
      const upload = new tus.Upload(file, {
        endpoint: "https://video.bunnycdn.com/tusupload",
        retryDelays: [0, 3000, 5000, 10000, 20000, 60000],
        headers: {
          AuthorizationSignature: session.upload.signature,
          AuthorizationExpire: String(session.upload.expirationTime),
          VideoId: session.videoId,
          LibraryId: session.upload.libraryId,
        },
        metadata: { filetype: fileType, title },
        onProgress: (uploaded, total) => {
          onProgress(total > 0 ? Math.floor((uploaded / total) * 100) : 0);
        },
        onError: (error) => reject(new Error(`Bunny Stream upload failed: ${error.message}`)),
        onSuccess: () => {
          onProgress(null);
          resolve();
        },
      });
      upload.start();
    });
  } catch (uploadError) {
    try {
      const cleanupResponse = await fetch(
        `/api/admin/upload/video?videoId=${encodeURIComponent(session.videoId)}`,
        { method: "DELETE" },
      );
      await readJson<{ removed: boolean }>(cleanupResponse);
    } catch (cleanupError) {
      const uploadMessage =
        uploadError instanceof Error ? uploadError.message : "The video upload failed.";
      const cleanupMessage =
        cleanupError instanceof Error
          ? cleanupError.message
          : "The incomplete video could not be removed.";
      throw new Error(`${uploadMessage} Cleanup also failed: ${cleanupMessage}`);
    }
    throw uploadError;
  }

  return { videoId: session.videoId, videoUrl: session.videoUrl };
}

async function uploadResource(
  file: File,
  courseId: string,
  onProgress: UploadProgressCallback,
): Promise<UploadedResource> {
  const result = await uploadFile<{ resource: UploadedResource }>(
    `/api/admin/upload/resource?courseId=${encodeURIComponent(courseId)}&fileName=${encodeURIComponent(file.name)}`,
    file,
    onProgress,
  );
  return result.resource;
}

function splitLines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function CourseDetailsEditor({
  course,
  onArchive,
  onSave,
  pending,
}: {
  course: Course;
  onArchive: () => void;
  onSave: (
    fields: CourseFormFields,
    thumbnailFile: File | null,
  ) => Promise<boolean>;
  pending: boolean;
}) {
  const [fields, setFields] = useState(() => courseToFormFields(course));
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailMessage, setThumbnailMessage] = useState("");
  const thumbnailInput = useRef<HTMLInputElement>(null);

  function updateField<Key extends keyof CourseFormFields>(
    key: Key,
    value: CourseFormFields[Key],
  ) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await onSave(fields, thumbnailFile)) {
      setThumbnailFile(null);
      if (thumbnailInput.current) thumbnailInput.current.value = "";
    }
  }

  return (
    <section className="admin-course-editor">
      <header className="admin-course-editor-heading">
        <div>
          <span className="eyebrow">Selected course</span>
          <h3>Edit course details</h3>
          <p>
            {course.status === "active"
              ? "This course is visible in the public catalog."
              : "This course is archived and hidden from the public catalog. Existing learners keep access."}
          </p>
        </div>
        {course.status === "active" ? (
          <button
            className="admin-danger-button"
            disabled={pending}
            onClick={onArchive}
            type="button"
          >
            Archive course
          </button>
        ) : (
          <span className="admin-archived-badge">Archived</span>
        )}
      </header>
      <form className="admin-form" onSubmit={submit}>
        <label>
          Course title
          <input
            maxLength={120}
            required
            value={fields.title}
            onChange={(event) => updateField("title", event.target.value)}
          />
        </label>
        <label>
          Subtitle
          <input
            maxLength={180}
            required
            value={fields.subtitle}
            onChange={(event) => updateField("subtitle", event.target.value)}
          />
        </label>
        <label>
          Course description
          <textarea
            maxLength={5000}
            required
            rows={5}
            value={fields.description}
            onChange={(event) => updateField("description", event.target.value)}
          />
        </label>
        <div className="admin-form-row">
          <label>
            Category
            <input
              maxLength={80}
              required
              value={fields.category}
              onChange={(event) => updateField("category", event.target.value)}
            />
          </label>
          <label>
            Level
            <select
              value={fields.level}
              onChange={(event) => updateField("level", event.target.value)}
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
              <option>All levels</option>
            </select>
          </label>
        </div>
        <div className="admin-form-row">
          <label>
            Language
            <input
              maxLength={40}
              required
              value={fields.language}
              onChange={(event) => updateField("language", event.target.value)}
            />
          </label>
          <label>
            Discounted price
            <input
              inputMode="decimal"
              max="1000000"
              min="1"
              required
              step="0.01"
              type="number"
              value={fields.priceAmount}
              onChange={(event) => updateField("priceAmount", event.target.value)}
            />
          </label>
          <label>
            Maximum price
            <input
              inputMode="decimal"
              max="1000000"
              min="1"
              required
              step="0.01"
              type="number"
              value={fields.listPriceAmount}
              onChange={(event) =>
                updateField("listPriceAmount", event.target.value)
              }
            />
          </label>
        </div>
        <span className="admin-hint">
          {discountSummary(
            fields.priceAmount,
            fields.listPriceAmount,
            fields.currency,
          ) || "Set the original price equal to or above the discounted price."}
        </span>
        <label>
          Discount reason <span className="admin-hint">Optional · shown as a highlighted offer on the course page</span>
          <input
            maxLength={180}
            value={fields.discountReason}
            onChange={(event) => updateField("discountReason", event.target.value)}
          />
        </label>
        <label>
          Currency
          <select
            required
            value={fields.currency}
            onChange={(event) => updateField("currency", event.target.value)}
          >
            <option value="INR">INR - Indian Rupee</option>
            <option value="USD">USD - US Dollar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GBP">GBP - British Pound</option>
          </select>
        </label>
        <label>
          Course cover thumbnail
          <span className="admin-hint">
            JPG, PNG, or WebP · optional · up to 5 MB. Uploading replaces the URL below.
          </span>
          <input
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              const error = file ? thumbnailError(file) : "";
              if (error) {
                setThumbnailMessage(error);
                setThumbnailFile(null);
                event.target.value = "";
                return;
              }
              setThumbnailMessage("");
              setThumbnailFile(file);
            }}
            ref={thumbnailInput}
            type="file"
          />
        </label>
        {thumbnailMessage && (
          <p className="admin-inline-error" role="alert">
            {thumbnailMessage}
          </p>
        )}
        <label>
          Cover image URL
          <input
            maxLength={2000}
            placeholder="https://..."
            type="url"
            value={fields.imageUrl}
            onChange={(event) => updateField("imageUrl", event.target.value)}
          />
        </label>
        <label>
          Learning outcomes <span className="admin-hint">One per line</span>
          <textarea
            rows={3}
            required
            value={fields.learningOutcomes}
            onChange={(event) =>
              updateField("learningOutcomes", event.target.value)
            }
          />
        </label>
        <label className="admin-checkbox-field">
          <input
            checked={fields.certificateEnabled}
            onChange={(event) =>
              updateField("certificateEnabled", event.target.checked)
            }
            type="checkbox"
          />
          <span>
            Award a certificate after the learner completes every lesson
            <small>Students can print it from My learning after reaching 100% progress.</small>
          </span>
        </label>
        <label>
          Requirements <span className="admin-hint">One per line</span>
          <textarea
            rows={3}
            value={fields.requirements}
            onChange={(event) => updateField("requirements", event.target.value)}
          />
        </label>
        <button className="button" disabled={pending} type="submit">
          {pending ? "Saving…" : "Save course changes"}
        </button>
      </form>
    </section>
  );
}

export function CourseManager() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [courseScreen, setCourseScreen] = useState<"catalog" | "create" | "details">("catalog");
  const [courseTab, setCourseTab] = useState<
    "details" | "curriculum" | "reviews"
  >("details");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [uploadProgress, setUploadProgress] = useState<{
    label: string;
    percentage: number | null;
  } | null>(null);
  const [courseFields, setCourseFields] = useState({
    title: "",
    subtitle: "",
    description: "",
    category: "",
    level: "Beginner",
    language: "English",
    priceAmount: "499",
    listPriceAmount: "499",
    discountReason: "",
    currency: "INR",
    imageUrl: "",
    certificateEnabled: false,
    requirements: "",
    learningOutcomes: "",
  });
  const [lectureTitle, setLectureTitle] = useState("");
  const [lectureDescription, setLectureDescription] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [selectedModuleId, setSelectedModuleId] = useState("none");
  const [courseThumbnailFile, setCourseThumbnailFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [lectureThumbnailFile, setLectureThumbnailFile] = useState<File | null>(null);
  const [resourceFiles, setResourceFiles] = useState<File[]>([]);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");
  const [editingLectureId, setEditingLectureId] = useState<string | null>(null);
  const [editLectureFields, setEditLectureFields] = useState({
    title: "",
    description: "",
    durationSeconds: "",
    thumbnailUrl: "",
  });
  const [editLectureThumbnailFile, setEditLectureThumbnailFile] =
    useState<File | null>(null);
  const [editVideoFile, setEditVideoFile] = useState<File | null>(null);
  const [editResourceFiles, setEditResourceFiles] = useState<File[]>([]);
  const [removedResourceIds, setRemovedResourceIds] = useState<string[]>([]);

  const selectedCourse = courses.find(
    (course) => course._id === selectedCourseId,
  );
  const activeModuleId =
    selectedModuleId === "none"
      ? ""
      : selectedCourse?.modules.some((module) => module.id === selectedModuleId)
        ? selectedModuleId
        : (selectedCourse?.modules[0]?.id ?? "");
  const trackUpload = (label: string): UploadProgressCallback => (percentage) =>
    setUploadProgress({ label, percentage });

  const loadCourses = useCallback(async () => {
    const response = await fetch("/api/admin/courses", { cache: "no-store" });
    if (response.status === 401) {
      router.push("/admin/login");
      return;
    }
    const result = await readJson<{ courses: Course[] }>(response);
    setCourses(result.courses);
    setSelectedCourseId((current) =>
      result.courses.some((course) => course._id === current)
        ? current
        : (result.courses[0]?._id ?? ""),
    );
  }, [router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadCourses()
        .catch((error: unknown) => {
          setMessage(
            error instanceof Error ? error.message : "Could not load courses.",
          );
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCourses]);

  async function createCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setUploadProgress(null);
    setMessage("");
    try {
      let imageUrl = courseFields.imageUrl;
      if (courseThumbnailFile) {
        setMessage("Uploading course thumbnail…");
        imageUrl = await uploadThumbnail(
          courseThumbnailFile,
          "course",
          trackUpload("Course thumbnail"),
        );
      }
      const response = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...courseFields,
          imageUrl,
          requirements: splitLines(courseFields.requirements),
          learningOutcomes: splitLines(courseFields.learningOutcomes),
        }),
      });
      const result = await readJson<{ course: Course }>(response);
      setCourses((current) => [result.course, ...current]);
      setSelectedCourseId(result.course._id);
      setCourseScreen("details");
      setCourseTab("curriculum");
      setCourseFields({
        title: "",
        subtitle: "",
        description: "",
        category: "",
        level: "Beginner",
        language: "English",
        priceAmount: "499",
        listPriceAmount: "499",
        discountReason: "",
        currency: "INR",
        imageUrl: "",
        certificateEnabled: false,
        requirements: "",
        learningOutcomes: "",
      });
      setCourseThumbnailFile(null);
      const thumbnailInput = document.getElementById(
        "course-thumbnail",
      ) as HTMLInputElement | null;
      if (thumbnailInput) thumbnailInput.value = "";
      setMessage("Course created. Add lectures before activating it.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create course.");
    } finally {
      setUploadProgress(null);
      setPending(false);
    }
  }

  async function uploadLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourse) return;
    if (!lectureTitle.trim()) {
      setMessage("Enter a lecture title.");
      return;
    }
    setPending(true);
    setUploadProgress(null);
    setMessage("Uploading video, thumbnails, and resources… Keep this page open.");
    let uploadedVideo: UploadedVideo | undefined;
    try {
      let thumbnailUrl: string | undefined;
      if (lectureThumbnailFile) {
        thumbnailUrl = await uploadThumbnail(
          lectureThumbnailFile,
          "lecture",
          trackUpload("Lecture thumbnail"),
        );
      }
      if (videoFile) {
        uploadedVideo = await uploadVideo(
          videoFile,
          lectureTitle.trim(),
          trackUpload("Lecture video"),
        );
      }
      const durationSeconds = videoFile
        ? await getVideoDuration(videoFile)
        : undefined;

      const uploadedResources: UploadedResource[] = [];
      for (const [index, file] of resourceFiles.entries()) {
        uploadedResources.push(
          await uploadResource(
            file,
            selectedCourse._id,
            trackUpload(`Resource ${index + 1} of ${resourceFiles.length}`),
          ),
        );
      }

      setUploadProgress({ label: "Saving lecture details", percentage: null });
      const lectureResponse = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/lectures`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: lectureTitle,
            description: lectureDescription,
            ...(activeModuleId ? { moduleId: activeModuleId } : {}),
            ...(uploadedVideo ?? {}),
            ...(durationSeconds ? { durationSeconds } : {}),
            ...(thumbnailUrl ? { thumbnailUrl } : {}),
            resources: uploadedResources,
          }),
        },
      );
      await readJson(lectureResponse);
      setLectureTitle("");
      setLectureDescription("");
      setVideoFile(null);
      setLectureThumbnailFile(null);
      setResourceFiles([]);
      const videoInput = document.getElementById(
        "lecture-video",
      ) as HTMLInputElement | null;
      const resourcesInput = document.getElementById(
        "lecture-resources",
      ) as HTMLInputElement | null;
      const lectureThumbnailInput = document.getElementById(
        "lecture-thumbnail",
      ) as HTMLInputElement | null;
      if (videoInput) videoInput.value = "";
      if (resourcesInput) resourcesInput.value = "";
      if (lectureThumbnailInput) lectureThumbnailInput.value = "";
      await loadCourses();
      setMessage("Lecture uploaded and saved as inactive.");
    } catch (error) {
      setMessage(
        `${error instanceof Error ? error.message : "Lecture upload failed."}${
          uploadedVideo
            ? " The video was already uploaded to Bunny; check the library before retrying."
            : ""
        }`,
      );
    } finally {
      setUploadProgress(null);
      setPending(false);
    }
  }

  async function createModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourse) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/modules`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: moduleTitle }),
        },
      );
      const result = await readJson<{ module: CourseModule }>(response);
      setCourses((current) =>
        current.map((course) =>
          course._id === selectedCourse._id
            ? { ...course, modules: [...course.modules, result.module] }
            : course,
        ),
      );
      setSelectedModuleId(result.module.id);
      setModuleTitle("");
      setMessage("Module created. You can now add lectures to it.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the module.");
    } finally {
      setPending(false);
    }
  }

  async function saveModule(module: CourseModule) {
    if (!selectedCourse || !editingModuleTitle.trim()) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/modules`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            moduleId: module.id,
            title: editingModuleTitle.trim(),
          }),
        },
      );
      await readJson(response);
      setEditingModuleId(null);
      setEditingModuleTitle("");
      await loadCourses();
      setMessage("Module updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update the module.");
    } finally {
      setPending(false);
    }
  }

  async function deleteModule(module: CourseModule) {
    if (!selectedCourse) return;
    if (!window.confirm(`Delete "${module.title}"? It must contain no lectures.`)) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/modules?moduleId=${encodeURIComponent(module.id)}`,
        { method: "DELETE" },
      );
      await readJson(response);
      if (activeModuleId === module.id) setSelectedModuleId("none");
      if (editingModuleId === module.id) setEditingModuleId(null);
      await loadCourses();
      setMessage("Module deleted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete the module.");
    } finally {
      setPending(false);
    }
  }

  async function updateStatus(
    url: string,
    body: Record<string, string>,
    successMessage: string,
  ) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      await readJson(response);
      await loadCourses();
      setMessage(successMessage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Status update failed.");
    } finally {
      setPending(false);
    }
  }

  async function saveCourseDetails(
    course: Course,
    fields: CourseFormFields,
    thumbnailFile: File | null,
  ): Promise<boolean> {
    setPending(true);
    setUploadProgress(null);
    setMessage("");
    try {
      let imageUrl = fields.imageUrl;
      if (thumbnailFile) {
        setMessage("Uploading course thumbnail…");
        imageUrl = await uploadThumbnail(
          thumbnailFile,
          "course",
          trackUpload("Course thumbnail"),
        );
      }
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(course._id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...fields,
            imageUrl,
            requirements: splitLines(fields.requirements),
            learningOutcomes: splitLines(fields.learningOutcomes),
          }),
        },
      );
      await readJson(response);
      await loadCourses();
      setMessage("Course details updated.");
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not update course details.",
      );
      return false;
    } finally {
      setUploadProgress(null);
      setPending(false);
    }
  }

  async function saveLectureDetails(
    event: FormEvent<HTMLFormElement>,
    lecture: Lecture,
  ) {
    event.preventDefault();
    if (!selectedCourse) return;
    const remainingResourceCount =
      lecture.resources.length -
      removedResourceIds.filter((id) =>
        lecture.resources.some((resource) => resource.id === id),
      ).length;
    if (remainingResourceCount + editResourceFiles.length > 30) {
      setMessage("A lecture can have up to 30 resources.");
      return;
    }
    if (editResourceFiles.some((file) => file.size > 25 * 1024 * 1024)) {
      setMessage("Each resource file must be 25 MB or smaller.");
      return;
    }
    const enteredDuration = editLectureFields.durationSeconds.trim();
    const parsedDuration = enteredDuration ? Number(enteredDuration) : undefined;
    if (
      parsedDuration !== undefined &&
      (!Number.isSafeInteger(parsedDuration) ||
        parsedDuration < 1 ||
        parsedDuration > 86400)
    ) {
      setMessage("Lecture duration must be between 1 and 86400 whole seconds.");
      return;
    }
    setPending(true);
    setUploadProgress(null);
    setMessage("");
    let uploadedVideo: UploadedVideo | undefined;
    let durationSeconds = parsedDuration;
    const uploadedResources: UploadedResource[] = [];
    let bunnyUploadsSucceeded = false;
    try {
      let thumbnailUrl = editLectureFields.thumbnailUrl.trim();
      if (editLectureThumbnailFile) {
        setMessage("Uploading lecture thumbnail…");
        thumbnailUrl = await uploadThumbnail(
          editLectureThumbnailFile,
          "lecture",
          trackUpload("Lecture thumbnail"),
        );
        bunnyUploadsSucceeded = true;
      }
      if (editVideoFile) {
        setMessage("Uploading replacement video…");
        uploadedVideo = await uploadVideo(
          editVideoFile,
          editLectureFields.title.trim(),
          trackUpload("Replacement video"),
        );
        durationSeconds = (await getVideoDuration(editVideoFile)) ?? durationSeconds;
        bunnyUploadsSucceeded = true;
      }

      const resources = lecture.resources.filter(
        (resource) => !removedResourceIds.includes(resource.id),
      );
      for (const [index, file] of editResourceFiles.entries()) {
        setMessage(`Uploading resource ${uploadedResources.length + 1} of ${editResourceFiles.length}…`);
        uploadedResources.push(
          await uploadResource(
            file,
            selectedCourse._id,
            trackUpload(`Resource ${index + 1} of ${editResourceFiles.length}`),
          ),
        );
        bunnyUploadsSucceeded = true;
      }

      setUploadProgress({ label: "Saving lecture details", percentage: null });
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/lectures`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lectureId: lecture.id,
            title: editLectureFields.title,
            description: editLectureFields.description,
            thumbnailUrl,
            ...(uploadedVideo ?? {}),
            ...(durationSeconds ? { durationSeconds } : {}),
            resources: [...resources, ...uploadedResources],
          }),
        },
      );
      await readJson(response);
      setEditingLectureId(null);
      setEditLectureThumbnailFile(null);
      setEditVideoFile(null);
      setEditResourceFiles([]);
      setRemovedResourceIds([]);
      await loadCourses();
      setMessage("Lecture details updated.");
    } catch (error) {
      setMessage(
        `${error instanceof Error ? error.message : "Could not update lecture details."}${
          bunnyUploadsSucceeded
            ? " One or more files were uploaded to Bunny but not saved to the course; check storage before retrying."
            : ""
        }`,
      );
    } finally {
      setUploadProgress(null);
      setPending(false);
    }
  }

  async function deleteLecture(lecture: Lecture) {
    if (!selectedCourse) return;
    const confirmed = window.confirm(
      `Remove "${lecture.title}" from this course? Its Bunny video and uploaded resources will remain in Bunny Storage.`,
    );
    if (!confirmed) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/lectures?lectureId=${encodeURIComponent(lecture.id)}`,
        { method: "DELETE" },
      );
      await readJson(response);
      if (editingLectureId === lecture.id) setEditingLectureId(null);
      await loadCourses();
      setMessage("Lecture removed from the course. Its Bunny uploads were kept.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete the lecture.");
    } finally {
      setPending(false);
    }
  }

  function archiveSelectedCourse() {
    if (!selectedCourse) return;
    const confirmed = window.confirm(
      `Archive "${selectedCourse.title}"? It will be removed from the public catalog, while course data, learner access, orders, and Bunny uploads are kept. You can reactivate it later.`,
    );
    if (!confirmed) return;
    void updateStatus(
      `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}`,
      { status: "inactive" },
      "Course archived. Its data and existing learner access were kept.",
    );
  }

  return (
    <section className="section-space admin-shell">
      <div className="container admin-dashboard">
        <header className="admin-heading admin-course-page-heading">
          <div>
            <span className="eyebrow">Course studio</span>
            <h1>
              {courseScreen === "catalog"
                ? "Your courses"
                : courseScreen === "create"
                  ? "Create a course"
                  : "Course workspace"}
            </h1>
            <p className="muted">
              {courseScreen === "catalog"
                ? "Manage your course catalog, update publishing status, and open a course workspace."
                : courseScreen === "create"
                  ? "Add the course details first. You can organize modules and upload lessons next."
                  : "Edit course information and manage its curriculum in separate workspaces."}
            </p>
          </div>
          {courseScreen === "catalog" ? (
            <button
              className="admin-primary-button"
              onClick={() => setCourseScreen("create")}
              type="button"
            >
              <Plus size={16} />
              Create new course
            </button>
          ) : (
            <button
              className="admin-secondary-button"
              onClick={() => setCourseScreen("catalog")}
              type="button"
            >
              <ArrowLeft size={15} />
              All courses
            </button>
          )}
        </header>

        {message && (
          <p className="admin-feedback" role="status" aria-live="polite">
            {message}
          </p>
        )}
        {uploadProgress && (
          <div
            className="admin-upload-progress"
            role="status"
            aria-live="polite"
          >
            <div className="admin-upload-progress-heading">
              <span>{uploadProgress.label}</span>
              <span>
                {uploadProgress.percentage === null
                  ? "Finalizing…"
                  : `${uploadProgress.percentage}%`}
              </span>
            </div>
            <progress
              aria-label={`${uploadProgress.label} progress`}
              max={100}
              value={uploadProgress.percentage ?? undefined}
            />
            <p>
              {uploadProgress.percentage === null
                ? "The file transfer is complete. Waiting for Bunny and saving course details."
                : "Uploading file… Keep this page open until the upload finishes."}
            </p>
          </div>
        )}

        <div className="admin-grid admin-course-view-grid">
          {courseScreen === "create" && (
          <section className="admin-panel admin-course-create-panel">
            <span className="eyebrow">Course details</span>
            <h2>Create a course</h2>
            <form className="admin-form" onSubmit={createCourse}>
              <label>
                Course title
                <input
                  maxLength={120}
                  required
                  value={courseFields.title}
                  onChange={(event) =>
                    setCourseFields({ ...courseFields, title: event.target.value })
                  }
                />
              </label>
              <label>
                Subtitle
                <input
                  maxLength={180}
                  required
                  value={courseFields.subtitle}
                  onChange={(event) =>
                    setCourseFields({ ...courseFields, subtitle: event.target.value })
                  }
                />
              </label>
              <label>
                Course description
                <textarea
                  maxLength={5000}
                  required
                  rows={5}
                  value={courseFields.description}
                  onChange={(event) =>
                    setCourseFields({
                      ...courseFields,
                      description: event.target.value,
                    })
                  }
                />
              </label>
              <div className="admin-form-row">
                <label>
                  Category
                  <input
                    maxLength={80}
                    required
                    value={courseFields.category}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        category: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Level
                  <select
                    value={courseFields.level}
                    onChange={(event) =>
                      setCourseFields({ ...courseFields, level: event.target.value })
                    }
                  >
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                    <option>All levels</option>
                  </select>
                </label>
              </div>
              <div className="admin-form-row">
                <label>
                  Language
                  <input
                    maxLength={40}
                    required
                    value={courseFields.language}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        language: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="admin-form-row">
                <label>
                  Discounted price
                  <input
                    inputMode="decimal"
                    max="1000000"
                    min="1"
                    required
                    step="0.01"
                    type="number"
                    value={courseFields.priceAmount}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        priceAmount: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Maximum price
                  <input
                    inputMode="decimal"
                    max="1000000"
                    min="1"
                    required
                    step="0.01"
                    type="number"
                    value={courseFields.listPriceAmount}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        listPriceAmount: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <span className="admin-hint">
                {discountSummary(
                  courseFields.priceAmount,
                  courseFields.listPriceAmount,
                  courseFields.currency,
                ) || "Set the original price equal to or above the discounted price."}
              </span>
              <div className="admin-form-row">
                <label>
                  Currency
                  <select
                    required
                    value={courseFields.currency}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        currency: event.target.value,
                      })
                    }
                  >
                    <option value="INR">INR - Indian Rupee</option>
                    <option value="USD">USD - US Dollar</option>
                    <option value="EUR">EUR - Euro</option>
                    <option value="GBP">GBP - British Pound</option>
                  </select>
                </label>
                <label>
                  Discount reason <span className="admin-hint">Optional · shown as a highlighted offer</span>
                  <input
                    maxLength={180}
                    value={courseFields.discountReason}
                    onChange={(event) =>
                      setCourseFields({
                        ...courseFields,
                        discountReason: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <label>
                Course cover thumbnail <span className="admin-hint">JPG, PNG, or WebP · optional · up to 5 MB</span>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  id="course-thumbnail"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    const error = file ? thumbnailError(file) : "";
                    if (error) {
                      setMessage(error);
                      setCourseThumbnailFile(null);
                      event.target.value = "";
                      return;
                    }
                    setMessage("");
                    setCourseThumbnailFile(file);
                  }}
                  type="file"
                />
              </label>
              <label>
                Or use a hosted cover image URL <span className="admin-hint">Optional HTTPS image; an uploaded thumbnail takes priority</span>
                <input
                  maxLength={2000}
                  placeholder="https://..."
                  type="url"
                  value={courseFields.imageUrl}
                  onChange={(event) =>
                    setCourseFields({
                      ...courseFields,
                      imageUrl: event.target.value,
                    })
                  }
                />
              </label>
              <label>
                Learning outcomes <span className="admin-hint">One per line</span>
                <textarea
                  rows={3}
                  required
                  value={courseFields.learningOutcomes}
                  onChange={(event) =>
                    setCourseFields({
                      ...courseFields,
                      learningOutcomes: event.target.value,
                    })
                  }
                />
              </label>
              <label className="admin-checkbox-field">
                <input
                  checked={courseFields.certificateEnabled}
                  onChange={(event) =>
                    setCourseFields({
                      ...courseFields,
                      certificateEnabled: event.target.checked,
                    })
                  }
                  type="checkbox"
                />
                <span>
                  Award a certificate after the learner completes every lesson
                  <small>Students can print it from My learning after reaching 100% progress.</small>
                </span>
              </label>
              <label>
                Requirements <span className="admin-hint">One per line</span>
                <textarea
                  rows={3}
                  value={courseFields.requirements}
                  onChange={(event) =>
                    setCourseFields({
                      ...courseFields,
                      requirements: event.target.value,
                    })
                  }
                />
              </label>
              <button className="button" disabled={pending} type="submit">
                Create course
              </button>
            </form>
          </section>
          )}

          {courseScreen !== "create" && (
          <section className="admin-panel admin-course-catalog-panel">
            {courseScreen === "catalog" && (
              <>
                <div className="admin-course-catalog-heading">
                  <div>
                    <span className="eyebrow">Your catalog</span>
                    <h2>All courses</h2>
                  </div>
                  <span className="admin-course-total">
                    {courses.length} {courses.length === 1 ? "course" : "courses"}
                  </span>
                </div>
                {loading ? (
                  <p className="muted">Loading courses…</p>
                ) : courses.length === 0 ? (
                  <div className="admin-course-empty">
                    <BookOpen size={22} />
                    <strong>Your course catalog is empty</strong>
                    <span>Create a course to start building your library.</span>
                  </div>
                ) : (
                  <div className="admin-course-list">
                    {courses.map((course) => (
                      <article className="admin-course-item" key={course._id}>
                        <div className="admin-course-card-art">
                          {course.imageUrl ? (
                            <Image alt="" fill sizes="(max-width: 560px) 100vw, 224px" src={course.imageUrl} unoptimized />
                          ) : (
                            <BookOpen aria-hidden="true" size={28} />
                          )}
                        </div>
                        <div className="admin-course-card-main">
                          <div className="admin-course-card-heading">
                            <div>
                              <span className="admin-course-category">{course.category}</span>
                              <h3>{course.title}</h3>
                            </div>
                            <span className={`admin-course-status-badge is-${course.status}`}>
                              {course.status}
                            </span>
                          </div>
                          <p>{course.subtitle}</p>
                          <div className="admin-course-card-meta">
                            <span><BookOpen size={14} /> {course.lectures.length} {course.lectures.length === 1 ? "lecture" : "lectures"}</span>
                            <span>{course.modules.length} {course.modules.length === 1 ? "module" : "modules"}</span>
                            <strong>{course.price}</strong>
                          </div>
                          <div className="admin-course-card-actions">
                            <button
                              className="admin-secondary-button"
                              onClick={() => {
                                setSelectedCourseId(course._id);
                                setCourseTab("details");
                                setCourseScreen("details");
                              }}
                              type="button"
                            >
                              Course details
                            </button>
                            <button
                              className="admin-secondary-button"
                              onClick={() =>
                                router.push(`/admin/preview/${encodeURIComponent(course._id)}`)
                              }
                              type="button"
                            >
                              <Eye size={15} />
                              Student view
                            </button>
                            <button
                              className="admin-status-button"
                              disabled={pending}
                              onClick={() =>
                                updateStatus(
                                  `/api/admin/courses/${encodeURIComponent(course._id)}`,
                                  {
                                    status:
                                      course.status === "active" ? "inactive" : "active",
                                  },
                                  `Course marked ${course.status === "active" ? "inactive" : "active"}.`,
                                )
                              }
                              type="button"
                            >
                              {course.status === "active" ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}

            {courseScreen === "details" && selectedCourse && (
              <>
                <header className="admin-course-detail-heading">
                  <div>
                    <span className="eyebrow">Course workspace</span>
                    <h2>{selectedCourse.title}</h2>
                    <p>{selectedCourse.category} · {selectedCourse.lectures.length} lectures · {selectedCourse.modules.length} modules</p>
                  </div>
                  <div className="admin-course-detail-actions">
                    <button
                      className="admin-secondary-button"
                      onClick={() =>
                        router.push(
                          `/admin/preview/${encodeURIComponent(selectedCourse._id)}`,
                        )
                      }
                      type="button"
                    >
                      <Eye size={15} />
                      Preview as student
                    </button>
                    <span className={`admin-course-status-badge is-${selectedCourse.status}`}>
                      {selectedCourse.status}
                    </span>
                    {selectedCourse.status === "inactive" && (
                      <button
                        className="admin-status-button"
                        disabled={pending}
                        onClick={() =>
                          updateStatus(
                            `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}`,
                            { status: "active" },
                            "Course marked active.",
                          )
                        }
                        type="button"
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                </header>
                <div aria-label="Course workspace sections" className="admin-course-tabs" role="tablist">
                  <button
                    aria-selected={courseTab === "details"}
                    aria-controls="admin-course-details-panel"
                    className={courseTab === "details" ? "is-active" : ""}
                    id="admin-course-tab-details"
                    onClick={() => setCourseTab("details")}
                    role="tab"
                    type="button"
                  >
                    Course details
                  </button>
                  <button
                    aria-selected={courseTab === "curriculum"}
                    aria-controls="admin-course-curriculum-panel"
                    className={courseTab === "curriculum" ? "is-active" : ""}
                    id="admin-course-tab-curriculum"
                    onClick={() => setCourseTab("curriculum")}
                    role="tab"
                    type="button"
                  >
                    Curriculum & lectures
                  </button>
                  <button
                    aria-selected={courseTab === "reviews"}
                    aria-controls="admin-course-reviews-panel"
                    className={courseTab === "reviews" ? "is-active" : ""}
                    id="admin-course-tab-reviews"
                    onClick={() => setCourseTab("reviews")}
                    role="tab"
                    type="button"
                  >
                    Ratings &amp; testimonials
                  </button>
                </div>
                <div
                  aria-labelledby="admin-course-tab-details"
                  className="admin-course-tab-panel"
                  hidden={courseTab !== "details"}
                  id="admin-course-details-panel"
                  role="tabpanel"
                >
                  <CourseDetailsEditor
                    course={selectedCourse}
                    onArchive={archiveSelectedCourse}
                    onSave={(fields, thumbnailFile) =>
                      saveCourseDetails(selectedCourse, fields, thumbnailFile)
                    }
                    pending={pending}
                  />
                </div>
                <div
                  aria-labelledby="admin-course-tab-curriculum"
                  className="admin-course-tab-panel"
                  hidden={courseTab !== "curriculum"}
                  id="admin-course-curriculum-panel"
                  role="tabpanel"
                >
                <div className="admin-divider" />
                <div className="admin-curriculum-heading">
                  <div>
                    <span className="eyebrow">Course curriculum</span>
                    <h3>Organize your lessons</h3>
                  </div>
                  <span>{selectedCourse.lectures.length} total lectures</span>
                </div>
                <form className="admin-form admin-module-create" onSubmit={createModule}>
                  <label>
                    Add a module
                    <input
                      maxLength={120}
                      placeholder="e.g. Getting started"
                      required
                      value={moduleTitle}
                      onChange={(event) => setModuleTitle(event.target.value)}
                    />
                  </label>
                  <button className="admin-secondary-button" disabled={pending} type="submit">
                    Add module
                  </button>
                </form>
                <span className="eyebrow">Lecture upload</span>
                <form className="admin-form" onSubmit={uploadLecture}>
                  <label>
                    Module
                    <select
                      value={activeModuleId || "none"}
                      onChange={(event) => setSelectedModuleId(event.target.value)}
                    >
                      <option value="none">Optional - use General module</option>
                      {selectedCourse.modules.map((module) => (
                        <option key={module.id} value={module.id}>
                          {module.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Lecture title
                    <input
                      maxLength={120}
                      required
                      value={lectureTitle}
                      onChange={(event) => setLectureTitle(event.target.value)}
                    />
                  </label>
                  <label>
                    Lecture description
                    <textarea
                      maxLength={2000}
                      rows={3}
                      value={lectureDescription}
                      onChange={(event) =>
                        setLectureDescription(event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Lecture video
                    <input
                      accept="video/*"
                      id="lecture-video"
                      onChange={(event) =>
                        setVideoFile(event.target.files?.[0] ?? null)
                      }
                      type="file"
                    />
                  </label>
                  <label>
                    Lecture thumbnail <span className="admin-hint">JPG, PNG, or WebP · optional · up to 5 MB</span>
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      id="lecture-thumbnail"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        const error = file ? thumbnailError(file) : "";
                        if (error) {
                          setMessage(error);
                          setLectureThumbnailFile(null);
                          event.target.value = "";
                          return;
                        }
                        setMessage("");
                        setLectureThumbnailFile(file);
                      }}
                      type="file"
                    />
                  </label>
                  <label>
                    Resources <span className="admin-hint">Optional files, up to 25 MB each</span>
                    <input
                      id="lecture-resources"
                      multiple
                      onChange={(event) =>
                        setResourceFiles(Array.from(event.target.files ?? []))
                      }
                      type="file"
                    />
                  </label>
                  <button
                    className="button"
                    disabled={pending}
                    type="submit"
                  >
                    {pending ? "Uploading…" : "Upload lecture"}
                  </button>
                </form>
                <div className="admin-module-list">
                  {selectedCourse.modules.map((module, moduleIndex) => {
                    const moduleLectures = selectedCourse.lectures.filter(
                      (lecture) => lecture.moduleId === module.id,
                    );
                    const firstLectureNumber = selectedCourse.modules
                      .slice(0, moduleIndex)
                      .reduce(
                        (total, previousModule) =>
                          total +
                          selectedCourse.lectures.filter(
                            (lecture) => lecture.moduleId === previousModule.id,
                          ).length,
                        1,
                      );
                    return (
                      <section className="admin-module-group" key={module.id}>
                        <header>
                          <div>
                            <span className="eyebrow">Module</span>
                            {editingModuleId === module.id ? (
                              <div className="admin-inline-edit">
                                <input
                                  maxLength={120}
                                  value={editingModuleTitle}
                                  onChange={(event) =>
                                    setEditingModuleTitle(event.target.value)
                                  }
                                />
                                <button
                                  className="admin-secondary-button"
                                  disabled={pending}
                                  onClick={() => saveModule(module)}
                                  type="button"
                                >
                                  Save
                                </button>
                                <button
                                  className="admin-secondary-button"
                                  disabled={pending}
                                  onClick={() => setEditingModuleId(null)}
                                  type="button"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <h4>{module.title}</h4>
                            )}
                          </div>
                          <div>
                            <span>
                              {moduleLectures.length} lecture
                              {moduleLectures.length === 1 ? "" : "s"}
                            </span>
                            {editingModuleId !== module.id && (
                              <>
                                <button
                                  className="admin-secondary-button"
                                  disabled={pending}
                                  onClick={() => {
                                    setEditingModuleId(module.id);
                                    setEditingModuleTitle(module.title);
                                  }}
                                  type="button"
                                >
                                  Edit
                                </button>
                                <button
                                  className="admin-danger-button"
                                  disabled={pending}
                                  onClick={() => deleteModule(module)}
                                  type="button"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </header>
                        <div className="admin-lecture-list">
                          {moduleLectures.map((lecture, index) => (
                    <article className="admin-lecture-item" key={lecture.id}>
                      <div className="admin-lecture-content">
                        {editingLectureId === lecture.id ? (
                          <form
                            className="admin-form"
                            onSubmit={(event) => saveLectureDetails(event, lecture)}
                          >
                            <label>
                              Lecture title
                              <input
                                maxLength={120}
                                required
                                value={editLectureFields.title}
                                onChange={(event) =>
                                  setEditLectureFields({
                                    ...editLectureFields,
                                    title: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Lecture description
                              <textarea
                                maxLength={2000}
                                rows={3}
                                value={editLectureFields.description}
                                onChange={(event) =>
                                  setEditLectureFields({
                                    ...editLectureFields,
                                    description: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Lecture duration <span className="admin-hint">Seconds · optional; detected automatically when uploading a video</span>
                              <input
                                inputMode="numeric"
                                max="86400"
                                min="1"
                                step="1"
                                type="number"
                                value={editLectureFields.durationSeconds}
                                onChange={(event) =>
                                  setEditLectureFields({
                                    ...editLectureFields,
                                    durationSeconds: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Lecture thumbnail URL
                              <input
                                maxLength={2000}
                                placeholder="https://..."
                                type="url"
                                value={editLectureFields.thumbnailUrl}
                                onChange={(event) =>
                                  setEditLectureFields({
                                    ...editLectureFields,
                                    thumbnailUrl: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Or upload a replacement thumbnail
                              <input
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(event) => {
                                  const file = event.target.files?.[0] ?? null;
                                  const error = file ? thumbnailError(file) : "";
                                  if (error) {
                                    setMessage(error);
                                    setEditLectureThumbnailFile(null);
                                    event.target.value = "";
                                    return;
                                  }
                                  setMessage("");
                                  setEditLectureThumbnailFile(file);
                                }}
                                type="file"
                              />
                            </label>
                            <label>
                              Replace lecture video
                              <span className="admin-hint">
                                Optional. Leave empty to keep the current Bunny video.
                              </span>
                              <input
                                accept="video/*"
                                onChange={(event) =>
                                  setEditVideoFile(
                                    event.target.files?.[0] ?? null,
                                  )
                                }
                                type="file"
                              />
                            </label>
                            {lecture.resources.length > 0 && (
                              <fieldset className="admin-resource-edit-list">
                                <legend>Current resources</legend>
                                {lecture.resources.map((resource) => (
                                  <label
                                    className="admin-resource-toggle"
                                    key={resource.id}
                                  >
                                    <input
                                      checked={!removedResourceIds.includes(resource.id)}
                                      onChange={(event) =>
                                        setRemovedResourceIds((current) =>
                                          event.target.checked
                                            ? current.filter((id) => id !== resource.id)
                                            : [...current, resource.id],
                                        )
                                      }
                                      type="checkbox"
                                    />
                                    <span>{resource.title}</span>
                                  </label>
                                ))}
                              </fieldset>
                            )}
                            <label>
                              Add resources
                              <span className="admin-hint">
                                Optional files, up to 25 MB each.
                              </span>
                              <input
                                multiple
                                onChange={(event) =>
                                  setEditResourceFiles(
                                    Array.from(event.target.files ?? []),
                                  )
                                }
                                type="file"
                              />
                            </label>
                            <p className="admin-hint">
                              Replaced videos and removed resources remain in Bunny Storage.
                            </p>
                            <div className="admin-inline-actions">
                              <button className="button" disabled={pending} type="submit">
                                Save lecture
                              </button>
                              <button
                                className="admin-secondary-button"
                                onClick={() => {
                                  setEditingLectureId(null);
                                  setEditLectureThumbnailFile(null);
                                  setEditVideoFile(null);
                                  setEditResourceFiles([]);
                                  setRemovedResourceIds([]);
                                }}
                                type="button"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <strong>
                              {firstLectureNumber + index}. {lecture.title}
                            </strong>
                            <p className="admin-lecture-description">
                              {lecture.description || ""}
                            </p>
                            {lecture.videoUrl && (
                              <a href={lecture.videoUrl} rel="noreferrer" target="_blank">
                                Open hosted video
                              </a>
                            )}
                            {lecture.resources.length > 0 && (
                              <ul>
                                {lecture.resources.map((resource) => (
                                  <li key={resource.id}>
                                    <a
                                      href={resource.url}
                                      rel="noreferrer"
                                      target="_blank"
                                    >
                                      {resource.title}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </>
                        )}
                      </div>
                      <div className="admin-lecture-actions">
                        <button
                          className="admin-status-button"
                          disabled={pending}
                          onClick={() =>
                            updateStatus(
                              `/api/admin/courses/${encodeURIComponent(selectedCourse._id)}/lectures`,
                              {
                                lectureId: lecture.id,
                                status:
                                  lecture.status === "active" ? "inactive" : "active",
                              },
                              `Lecture marked ${lecture.status === "active" ? "inactive" : "active"}.`,
                            )
                          }
                          type="button"
                        >
                          {lecture.status}
                        </button>
                        {editingLectureId !== lecture.id && (
                          <button
                            className="admin-secondary-button"
                            disabled={pending}
                            onClick={() => {
                              setEditingLectureId(lecture.id);
                              setEditLectureFields({
                                title: lecture.title,
                                description: lecture.description ?? "",
                                durationSeconds: lecture.durationSeconds
                                  ? String(lecture.durationSeconds)
                                  : "",
                                thumbnailUrl: lecture.thumbnailUrl ?? "",
                              });
                              setEditLectureThumbnailFile(null);
                              setEditVideoFile(null);
                              setEditResourceFiles([]);
                              setRemovedResourceIds([]);
                            }}
                            type="button"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          className="admin-danger-button"
                          disabled={pending}
                          onClick={() => void deleteLecture(lecture)}
                          type="button"
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
                </div>
                <div
                  aria-labelledby="admin-course-tab-reviews"
                  className="admin-course-tab-panel"
                  hidden={courseTab !== "reviews"}
                  id="admin-course-reviews-panel"
                  role="tabpanel"
                >
                  {courseTab === "reviews" && (
                    <CourseReviewsManager courseId={selectedCourse._id} />
                  )}
                </div>
              </>
            )}
          </section>
          )}
        </div>
      </div>
    </section>
  );
}
