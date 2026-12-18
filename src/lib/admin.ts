import "server-only";

import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import {
  MongoClient,
  MongoServerError,
  ObjectId,
  type Collection,
  type Db,
  type Document,
} from "mongodb";
import {
  calculateCourseProgress,
  isLessonComplete,
} from "@/lib/course-progress";

export const adminSessionCookie = "coding_world_admin";
export const adminSessionLifetimeSeconds = 8 * 60 * 60;

export class AdminError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AdminError";
  }
}

export type CourseStatus = "active" | "inactive";
export type LectureStatus = "active" | "inactive";

export type CourseResource = {
  id: string;
  title: string;
  fileName: string;
  url: string;
};

export type CourseModule = {
  id: string;
  title: string;
  createdAt: Date;
};

export type CourseLecture = {
  id: string;
  moduleId?: string;
  title: string;
  description?: string;
  durationSeconds?: number;
  videoId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  resources: CourseResource[];
  status: LectureStatus;
  createdAt: Date;
};

export type PaymentProvider = "razorpay" | "stripe" | "paypal";
export type OrderStatus = "pending" | "paid" | "failed" | "refunded";

type CourseDocument = Document & {
  _id: ObjectId;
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
  imageUrl?: string;
  certificateEnabled?: boolean;
  requirements: string[];
  learningOutcomes: string[];
  status: CourseStatus;
  modules?: CourseModule[];
  lectures: CourseLecture[];
  createdAt: Date;
  updatedAt: Date;
};

type AdminUserDocument = Document & {
  _id: ObjectId;
  name: string;
  email: string;
  phone?: string;
  emailVerifiedAt: Date;
  accountStatus?: "active" | "suspended";
  createdAt: Date;
  authVersion: number;
};

export type OrderDocument = Document & {
  _id: ObjectId;
  userId: ObjectId;
  userName: string;
  userEmail: string;
  courseId: ObjectId;
  courseTitle: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  providerOrderId?: string;
  providerPaymentId?: string;
  checkoutUrl?: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  paidAt?: Date;
};

type EnrollmentDocument = Document & {
  _id: ObjectId;
  userId: ObjectId;
  courseId: ObjectId;
  orderId: ObjectId;
  createdAt: Date;
  expiresAt?: Date;
};

type LearnerProgressDocument = Document & {
  _id: ObjectId;
  userId: ObjectId;
  courseId: ObjectId;
  completedLectureIds?: string[];
  watchedSecondsByLectureId?: Record<string, number>;
  certificateId?: string;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

type CourseReviewDocument = Document & {
  _id: ObjectId;
  courseId: ObjectId;
  userId?: ObjectId;
  reviewerName: string;
  rating: number;
  testimonial?: string;
  source: "learner" | "admin";
  status: "pending" | "approved";
  createdAt: Date;
  updatedAt: Date;
};

type AdminCollections = {
  courses: Collection<CourseDocument>;
  users: Collection<AdminUserDocument>;
  orders: Collection<OrderDocument>;
  enrollments: Collection<EnrollmentDocument>;
  learnerProgress: Collection<LearnerProgressDocument>;
  courseReviews: Collection<CourseReviewDocument>;
};

export type CourseReviewInfo = {
  id: string;
  reviewerName: string;
  rating: number;
  testimonial: string;
  source: "learner" | "admin";
  status: "pending" | "approved";
  createdAt: string;
};

export type CourseDetails = {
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
};

const globalForAdmin = globalThis as typeof globalThis & {
  adminMongoClient?: MongoClient;
  adminMongoClientPromise?: Promise<MongoClient>;
  adminMongoUri?: string;
  adminIndexesKey?: string;
  adminIndexesPromise?: Promise<void>;
};

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new AdminError(
      "Admin is not configured. Set ADMIN_SESSION_SECRET to a random value of at least 32 characters.",
      503,
    );
  }
  return secret;
}

function safeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function verifyAdminCredentials(email: string, password: string) {
  const configuredEmail = process.env.ADMIN_EMAIL;
  const configuredPassword = process.env.ADMIN_PASSWORD;
  getSessionSecret();
  if (!configuredEmail || !configuredPassword) {
    throw new AdminError(
      "Admin is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD.",
      503,
    );
  }
  if (email.length > 254 || password.length > 1024) return false;
  return (
    safeEqual(email.trim().toLowerCase(), configuredEmail.trim().toLowerCase()) &&
    safeEqual(password, configuredPassword)
  );
}

function sessionSignature(expiresAt: string, nonce: string) {
  return createHmac("sha256", getSessionSecret())
    .update(`${expiresAt}.${nonce}`)
    .digest("base64url");
}

export function createAdminSession() {
  const expiresAt = String(
    Math.floor(Date.now() / 1000) + adminSessionLifetimeSeconds,
  );
  const nonce = randomBytes(32).toString("base64url");
  return `${expiresAt}.${nonce}.${sessionSignature(expiresAt, nonce)}`;
}

export function isAdminSessionValid(token: string | undefined) {
  if (!token) return false;
  const [expiresAt, nonce, signature, extra] = token.split(".");
  if (!expiresAt || !nonce || !signature || extra) return false;
  const expiry = Number(expiresAt);
  if (!Number.isSafeInteger(expiry) || expiry <= Math.floor(Date.now() / 1000)) {
    return false;
  }
  try {
    return safeEqual(signature, sessionSignature(expiresAt, nonce));
  } catch {
    return false;
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) throw new AdminError("Request origin could not be verified.", 403);
  try {
    if (new URL(origin).origin !== new URL(request.url).origin) {
      throw new AdminError("Cross-origin admin request rejected.", 403);
    }
  } catch (error) {
    if (error instanceof AdminError) throw error;
    throw new AdminError("Request origin could not be verified.", 403);
  }
}

export async function getAdminDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new AdminError("MongoDB is not configured.", 503);

  let clientPromise = globalForAdmin.adminMongoClientPromise;
  if (!clientPromise || globalForAdmin.adminMongoUri !== uri) {
    const client = new MongoClient(uri, { maxPoolSize: 10 });
    globalForAdmin.adminMongoClient = client;
    globalForAdmin.adminMongoUri = uri;
    clientPromise = client.connect();
    globalForAdmin.adminMongoClientPromise = clientPromise;
    globalForAdmin.adminIndexesPromise = undefined;
  }

  let client: MongoClient;
  try {
    client = await clientPromise;
  } catch (error) {
    if (globalForAdmin.adminMongoClientPromise === clientPromise) {
      globalForAdmin.adminMongoClientPromise = undefined;
      globalForAdmin.adminMongoClient = undefined;
      globalForAdmin.adminMongoUri = undefined;
      globalForAdmin.adminIndexesPromise = undefined;
    }
    console.error(
      "Admin MongoDB connection failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    throw new AdminError("Could not reach MongoDB.", 503);
  }

  const database = client.db(process.env.MONGODB_DB || "coding_world");
  const indexKey = `${uri}:${database.databaseName}`;
  if (
    !globalForAdmin.adminIndexesPromise ||
    globalForAdmin.adminIndexesKey !== indexKey
  ) {
    globalForAdmin.adminIndexesKey = indexKey;
    globalForAdmin.adminIndexesPromise = Promise.all([
      database
        .collection<OrderDocument>("cw_orders")
        .createIndex({ createdAt: -1 }),
      database
        .collection<OrderDocument>("cw_orders")
        .createIndex({ provider: 1, providerOrderId: 1 }, { sparse: true }),
      database
        .collection<OrderDocument>("cw_orders")
        .createIndex(
          { userId: 1, courseId: 1 },
          {
            unique: true,
            partialFilterExpression: { status: "pending" },
          },
        ),
      database
        .collection<EnrollmentDocument>("cw_enrollments")
        .createIndex({ userId: 1, courseId: 1 }, { unique: true }),
      database
        .collection<EnrollmentDocument>("cw_enrollments")
        .createIndex({ orderId: 1 }, { unique: true }),
      database
        .collection<LearnerProgressDocument>("cw_learner_progress")
        .createIndex({ userId: 1, courseId: 1 }, { unique: true }),
      database
        .collection<CourseReviewDocument>("cw_course_reviews")
        .createIndex({ courseId: 1, status: 1, createdAt: -1 }),
      database
        .collection<CourseReviewDocument>("cw_course_reviews")
        .createIndex(
          { courseId: 1, userId: 1 },
          {
            unique: true,
            partialFilterExpression: { source: "learner" },
          },
        ),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        globalForAdmin.adminIndexesPromise = undefined;
        throw error;
      });
  }
  await globalForAdmin.adminIndexesPromise;
  return database;
}

async function getCollections(): Promise<AdminCollections> {
  const database = await getAdminDatabase();
  return {
    courses: database.collection<CourseDocument>("cw_courses"),
    users: database.collection<AdminUserDocument>("cw_users"),
    orders: database.collection<OrderDocument>("cw_orders"),
    enrollments: database.collection<EnrollmentDocument>("cw_enrollments"),
    learnerProgress: database.collection<LearnerProgressDocument>("cw_learner_progress"),
    courseReviews: database.collection<CourseReviewDocument>("cw_course_reviews"),
  };
}

function serializeCourse(course: CourseDocument) {
  const legacyModuleId = `legacy-${course._id.toHexString()}`;
  const modules = [...(course.modules ?? [])];
  const lectures = course.lectures.map((lecture) => ({
    ...lecture,
    moduleId: lecture.moduleId ?? legacyModuleId,
  }));
  if (
    lectures.some((lecture) => lecture.moduleId === legacyModuleId) &&
    !modules.some((module) => module.id === legacyModuleId)
  ) {
    modules.push({
      id: legacyModuleId,
      title: "Course content",
      createdAt: course.createdAt,
    });
  }
  return {
    ...course,
    _id: course._id.toHexString(),
    slug: course.slug ?? slugify(course.title),
    certificateEnabled: course.certificateEnabled ?? false,
    modules,
    lectures,
  };
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "course";
}

export async function listAdminCourses() {
  const { courses } = await getCollections();
  const items = await courses.find({}).sort({ updatedAt: -1 }).toArray();
  return items.map(serializeCourse);
}

export async function createCourse(details: CourseDetails) {
  const { courses } = await getCollections();
  const now = new Date();
  const course: CourseDocument = {
    _id: new ObjectId(),
    ...details,
    slug: slugify(details.title),
    status: "inactive",
    modules: [],
    lectures: [],
    createdAt: now,
    updatedAt: now,
  };
  await courses.insertOne(course);
  return serializeCourse(course);
}

export async function updateCourseDetails(
  courseIdInput: string,
  details: CourseDetails,
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const { imageUrl, discountReason, ...fields } = details;
  const fieldsWithSlug = { ...fields, slug: slugify(details.title) };
  const unsetFields = {
    ...(!imageUrl ? { imageUrl: "" } : {}),
    ...(!discountReason ? { discountReason: "" } : {}),
  };
  const result = await courses.updateOne(
    { _id: courseId },
    {
      $set: {
        ...fieldsWithSlug,
        ...(imageUrl ? { imageUrl } : {}),
        ...(discountReason ? { discountReason } : {}),
        updatedAt: new Date(),
      },
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
    },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Course was not found.", 404);
  }
}

export async function beginCourseOrder(
  userEmail: string,
  courseIdInput: string,
  provider: PaymentProvider,
) {
  const { courses, users, enrollments, orders } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const [user, course] = await Promise.all([
    users.findOne(
      { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
      { projection: { _id: 1, name: 1, email: 1 } },
    ),
    courses.findOne({ _id: courseId, status: "active" }),
  ]);
  if (!user) throw new AdminError("Sign in with an active learner account.", 401);
  if (!course) throw new AdminError("This course is not available for purchase.", 404);
  const existingEnrollment = await enrollments.findOne({ userId: user._id, courseId });
  if (
    existingEnrollment &&
    (
      existingEnrollment.expiresAt
        ? existingEnrollment.expiresAt.getTime() > Date.now()
        : existingEnrollment.createdAt.getTime() + 2 * 365 * 24 * 60 * 60 * 1000 > Date.now()
    )
  ) {
    throw new AdminError("You already have access to this course.", 409);
  }
  if (
    typeof course.priceAmountMinor !== "number" ||
    !Number.isSafeInteger(course.priceAmountMinor) ||
    course.priceAmountMinor <= 0 ||
    !course.currency ||
    !/^[A-Z]{3}$/.test(course.currency)
  ) {
    throw new AdminError("This course does not have a valid published price.", 409);
  }

  const now = new Date();
  const order: OrderDocument = {
    _id: new ObjectId(),
    userId: user._id,
    userName: user.name,
    userEmail: user.email,
    courseId,
    courseTitle: course.title,
    amount: course.priceAmountMinor,
    currency: course.currency,
    provider,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  const staleBefore = new Date(Date.now() - 30 * 60 * 1000);
  await orders.updateMany(
    {
      userId: user._id,
      courseId,
      status: "pending",
      createdAt: { $lt: staleBefore },
    },
    { $set: { status: "failed", updatedAt: now } },
  );
  const existing = await orders.findOne({
    userId: user._id,
    courseId,
    status: "pending",
  });
  if (existing) {
    throw new AdminError("A checkout for this course is already in progress.", 409);
  }
  try {
    await orders.insertOne(order);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AdminError("A checkout for this course is already in progress.", 409);
    }
    throw error;
  }
  return order;
}

export async function setOrderProviderDetails(
  orderId: string,
  providerOrderId: string,
  checkoutUrl?: string,
) {
  const { orders } = await getCollections();
  const result = await orders.updateOne(
    { _id: courseObjectId(orderId), status: "pending" },
    {
      $set: {
        providerOrderId,
        ...(checkoutUrl ? { checkoutUrl } : {}),
        updatedAt: new Date(),
      },
    },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("The order is no longer available.", 409);
  }
}

export async function getOrderForLearner(orderId: string, userEmail: string) {
  const { orders } = await getCollections();
  return orders.findOne({
    _id: courseObjectId(orderId),
    userEmail: userEmail.toLowerCase(),
  });
}

export async function getOrderById(orderId: string) {
  const { orders } = await getCollections();
  return orders.findOne({ _id: courseObjectId(orderId) });
}

export async function setOrderFailed(orderId: string) {
  const { orders } = await getCollections();
  await orders.updateOne(
    { _id: courseObjectId(orderId), status: "pending" },
    { $set: { status: "failed", updatedAt: new Date() } },
  );
}

export async function getOrderByProviderId(
  provider: PaymentProvider,
  providerOrderId: string,
) {
  const { orders } = await getCollections();
  return orders.findOne({ provider, providerOrderId });
}

export async function markOrderPaid(
  orderId: string,
  provider: PaymentProvider,
  providerPaymentId: string,
) {
  const { orders, enrollments } = await getCollections();
  const id = courseObjectId(orderId);
  const order = await orders.findOne({ _id: id, provider });
  if (!order) throw new AdminError("Order was not found.", 404);
  if (
    order.status === "paid" &&
    order.providerPaymentId &&
    order.providerPaymentId !== providerPaymentId
  ) {
    throw new AdminError("The order has a different recorded payment.", 409);
  }
  if (order.status === "refunded" || order.status === "failed") {
    throw new AdminError("This order cannot be marked paid.", 409);
  }

  const now = new Date();
  const update = await orders.updateOne(
    {
      _id: id,
      provider,
      status: { $in: ["pending", "paid"] },
      $or: [
        { providerPaymentId },
        { providerPaymentId: { $exists: false } },
      ],
    },
    {
      $set: {
        status: "paid",
        providerPaymentId,
        paidAt: order.paidAt ?? now,
        updatedAt: now,
      },
    },
  );
  if (update.matchedCount !== 1) {
    const latest = await orders.findOne({ _id: id });
    if (latest?.status !== "paid" || latest.providerPaymentId !== providerPaymentId) {
      throw new AdminError("The order has a conflicting payment state.", 409);
    }
  }
  await enrollments.updateOne(
    { userId: order.userId, courseId: order.courseId },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        userId: order.userId,
        courseId: order.courseId,
        orderId: order._id,
        createdAt: now,
        expiresAt: new Date(now.getTime() + 2 * 365 * 24 * 60 * 60 * 1000),
      },
    },
    { upsert: true },
  );
  return order;
}

function isEnrollmentActive(enrollment: EnrollmentDocument, now: number) {
  return enrollment.expiresAt
    ? enrollment.expiresAt.getTime() > now
    : enrollment.createdAt.getTime() + 2 * 365 * 24 * 60 * 60 * 1000 > now;
}

export async function listLearnerCourseIds(userEmail: string) {
  const { users, enrollments } = await getCollections();
  const user = await users.findOne(
    { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
    { projection: { _id: 1 } },
  );
  if (!user) throw new AdminError("Sign in with an active learner account.", 401);
  const enrolled = await enrollments
    .find(
      { userId: user._id },
      { projection: { courseId: 1, createdAt: 1, expiresAt: 1 } },
    )
    .toArray();
  return enrolled
    .filter((item) => isEnrollmentActive(item, Date.now()))
    .map((item) => item.courseId.toHexString());
}

export async function listLearnerCourses(userEmail: string) {
  const { users, enrollments, courses, learnerProgress } = await getCollections();
  const user = await users.findOne(
    { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
    { projection: { _id: 1, name: 1 } },
  );
  if (!user) throw new AdminError("Sign in with an active learner account.", 401);
  const enrolled = await enrollments.find({ userId: user._id }).toArray();
  const now = Date.now();
  const activeEnrollments = enrolled.filter((item) =>
    isEnrollmentActive(item, now),
  );
  const ids = activeEnrollments.map((item) => item.courseId);
  if (ids.length === 0) return [];
  const [records, progressRecords] = await Promise.all([
    courses.find({ _id: { $in: ids } }).toArray(),
    learnerProgress.find({ userId: user._id, courseId: { $in: ids } }).toArray(),
  ]);
  const progressByCourseId = new Map(
    progressRecords.map((item) => [item.courseId.toHexString(), item]),
  );
  const enrollmentByCourseId = new Map(
    activeEnrollments.map((item) => [
      item.courseId.toHexString(),
      item.expiresAt ?? new Date(item.createdAt.getTime() + 2 * 365 * 24 * 60 * 60 * 1000),
    ]),
  );
  return records.map((course) => {
    const serialized = serializeCourse(course);
    const activeLectures = serialized.lectures.filter(
      (lecture) => lecture.status === "active",
    );
    const storedProgress = progressByCourseId.get(course._id.toHexString());
    const progress = calculateCourseProgress(
      activeLectures,
      storedProgress?.watchedSecondsByLectureId,
      storedProgress?.completedLectureIds,
    );
    const certificateAvailable =
      serialized.certificateEnabled &&
      activeLectures.length > 0 &&
      progress.completedLectureIds.length === activeLectures.length &&
      Boolean(storedProgress?.certificateId);
    return {
      ...serialized,
      learnerName: user.name,
      accessExpiresAt: enrollmentByCourseId
        .get(course._id.toHexString())
        ?.toISOString(),
      lectures: activeLectures,
      ...progress,
      certificateAvailable,
      ...(certificateAvailable && storedProgress?.certificateId
        ? {
            certificateId: storedProgress.certificateId,
            certificateIssuedAt: storedProgress.completedAt?.toISOString(),
          }
        : {}),
    };
  });
}

export async function getAdminCoursePreview(courseIdInput: string) {
  const { courses } = await getCollections();
  const course = await courses.findOne({ _id: courseObjectId(courseIdInput) });
  if (!course) throw new AdminError("Course was not found.", 404);
  const serialized = serializeCourse(course);
  return {
    ...serialized,
    lectures: serialized.lectures.filter(
      (lecture) => lecture.status === "active",
    ),
  };
}

export async function markLearnerLectureCompleted(
  userEmail: string,
  courseIdInput: string,
  lectureId: string,
  watchProgress?: { watchedSeconds: number; videoDurationSeconds: number },
) {
  const { users, enrollments, courses, learnerProgress } = await getCollections();
  const normalizedCourseId = courseIdInput.trim().toLowerCase();
  const [user, course] = await Promise.all([
    users.findOne(
      { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
      { projection: { _id: 1 } },
    ),
    /^[\da-f]{24}$/i.test(normalizedCourseId)
      ? courses.findOne({ _id: new ObjectId(normalizedCourseId) })
      : courses
          .find({})
          .toArray()
          .then(
            (records) =>
              records.find(
                (record) =>
                  (record.slug ?? slugify(record.title)) === normalizedCourseId,
              ) ?? null,
          ),
  ]);
  if (!user) throw new AdminError("Sign in with an active learner account.", 401);
  if (!course) throw new AdminError("Course was not found.", 404);
  const courseId = course._id;

  const enrollment = await enrollments.findOne({ userId: user._id, courseId });
  const hasAccess =
    enrollment &&
    (enrollment.expiresAt
      ? enrollment.expiresAt.getTime() > Date.now()
      : enrollment.createdAt.getTime() + 2 * 365 * 24 * 60 * 60 * 1000 >
        Date.now());
  if (!hasAccess) {
    throw new AdminError("You do not have access to this course.", 403);
  }

  let activeLectures = course.lectures.filter(
    (lecture) => lecture.status === "active",
  );
  const lecture = activeLectures.find((item) => item.id === lectureId);
  if (!lecture) {
    throw new AdminError("This lesson is not available in the course.", 404);
  }

  const now = new Date();
  let durationSeconds = lecture.durationSeconds;
  if (
    !durationSeconds &&
    watchProgress &&
    Number.isSafeInteger(watchProgress.videoDurationSeconds) &&
    watchProgress.videoDurationSeconds > 0 &&
    watchProgress.videoDurationSeconds <= 86400
  ) {
    durationSeconds = watchProgress.videoDurationSeconds;
    await courses.updateOne(
      {
        _id: courseId,
        lectures: {
          $elemMatch: {
            id: lectureId,
            durationSeconds: { $in: [null, 0] },
          },
        },
      },
      {
        $set: {
          "lectures.$.durationSeconds": durationSeconds,
          updatedAt: now,
        },
      },
    );
    activeLectures = activeLectures.map((item) =>
      item.id === lectureId ? { ...item, durationSeconds } : item,
    );
  }
  const previousProgress = await learnerProgress.findOne({
    userId: user._id,
    courseId,
  });
  const current = calculateCourseProgress(
    activeLectures,
    previousProgress?.watchedSecondsByLectureId,
    previousProgress?.completedLectureIds,
  );
  const lectureDuration = current.durationSecondsByLectureId[lectureId];
  const savedSeconds =
    previousProgress?.watchedSecondsByLectureId?.[lectureId] ?? 0;
  const requestedSeconds = watchProgress
    ? Math.max(0, Math.floor(watchProgress.watchedSeconds))
    : lectureDuration;
  const cappedSeconds = Math.min(lectureDuration, requestedSeconds);
  const nextSeconds = Math.max(savedSeconds, cappedSeconds);
  const isLectureComplete = isLessonComplete(nextSeconds, lectureDuration);
  const creditedSeconds = isLectureComplete ? lectureDuration : nextSeconds;
  await learnerProgress.updateOne(
    { userId: user._id, courseId },
    {
      $setOnInsert: {
        _id: new ObjectId(),
        userId: user._id,
        courseId,
        createdAt: now,
      },
      $max: {
        [`watchedSecondsByLectureId.${lectureId}`]: creditedSeconds,
      },
      ...(isLectureComplete
        ? { $addToSet: { completedLectureIds: lectureId } }
        : {}),
      $set: { updatedAt: now },
    },
    { upsert: true },
  );
  let storedProgress = await learnerProgress.findOne({
    userId: user._id,
    courseId,
  });
  if (!storedProgress) {
    throw new AdminError("Could not save lesson progress.", 503);
  }

  const progress = calculateCourseProgress(
    activeLectures,
    storedProgress.watchedSecondsByLectureId,
    storedProgress.completedLectureIds,
  );
  const isComplete =
    activeLectures.length > 0 &&
    progress.completedLectureIds.length === activeLectures.length;
  if (isComplete && course.certificateEnabled && !storedProgress.certificateId) {
    await learnerProgress.updateOne(
      { _id: storedProgress._id, certificateId: { $exists: false } },
      { $set: { certificateId: randomUUID(), completedAt: now } },
    );
    storedProgress = await learnerProgress.findOne({
      userId: user._id,
      courseId,
    });
  }

  return {
    ...progress,
    certificateAvailable: isComplete && course.certificateEnabled === true,
    ...(isComplete && course.certificateEnabled && storedProgress?.certificateId
      ? {
          certificateId: storedProgress.certificateId,
          certificateIssuedAt: storedProgress.completedAt?.toISOString(),
        }
      : {}),
  };
}

export async function getAdminOverview() {
  const { courses, users, orders } = await getCollections();
  const now = new Date();
  const [learnerCount, suspendedCount, courseCount, activeCourseCount, paidCount, sales, recentOrders] =
    await Promise.all([
      users.countDocuments({}),
      users.countDocuments({ accountStatus: "suspended" }),
      courses.countDocuments({}),
      courses.countDocuments({ status: "active" }),
      orders.countDocuments({ status: "paid" }),
      orders
        .aggregate<{ _id: string; total: number }>([
          { $match: { status: "paid" } },
          { $group: { _id: "$currency", total: { $sum: "$amount" } } },
        ])
        .toArray(),
      orders
        .find(
          {},
          {
            projection: {
              userName: 1,
              userEmail: 1,
              courseTitle: 1,
              amount: 1,
              currency: 1,
              status: 1,
              createdAt: 1,
            },
          },
        )
        .sort({ createdAt: -1 })
        .limit(6)
        .toArray(),
    ]);

  return {
    learners: learnerCount - suspendedCount,
    suspendedLearners: suspendedCount,
    courses: courseCount,
    activeCourses: activeCourseCount,
    paidOrders: paidCount,
    sales: sales.map((item) => ({
      currency: item._id,
      amount: item.total,
    })),
    recentOrders,
    generatedAt: now,
  };
}

export async function listAdminLearners() {
  const { users, enrollments } = await getCollections();
  const records = await users
    .find(
      {},
      {
        projection: {
          name: 1,
          email: 1,
          phone: 1,
          emailVerifiedAt: 1,
          accountStatus: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  const ids = records.map((user) => user._id);
  const enrollmentCounts = await enrollments
    .aggregate<{ _id: ObjectId; count: number }>([
      { $match: { userId: { $in: ids } } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ])
    .toArray();
  const counts = new Map(
    enrollmentCounts.map((entry) => [entry._id.toHexString(), entry.count]),
  );
  return records.map((user) => ({
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    verified: Boolean(user.emailVerifiedAt),
    status: user.accountStatus ?? "active",
    createdAt: user.createdAt,
    courseCount: counts.get(user._id.toHexString()) ?? 0,
  }));
}

export async function setLearnerStatus(
  id: string,
  status: "active" | "suspended",
) {
  const { users } = await getCollections();
  const result = await users.updateOne(
    { _id: courseObjectId(id) },
    { $set: { accountStatus: status }, $inc: { authVersion: 1 } },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Learner was not found.", 404);
  }
}

export async function listAdminOrders() {
  const { orders } = await getCollections();
  const results = await orders.find({}).sort({ createdAt: -1 }).limit(500).toArray();
  return results.map((order) => ({
    ...order,
    _id: order._id.toHexString(),
    userId: order.userId.toHexString(),
    courseId: order.courseId.toHexString(),
  }));
}

export async function getPublishedCourses() {
  const { courses } = await getCollections();
  const records = await courses
    .find({ status: "active" })
    .sort({ createdAt: -1 })
    .toArray();
  return records.map((course) => {
    const serialized = serializeCourse(course);
    return {
      ...serialized,
      lectures: serialized.lectures.filter(
        (lecture) => lecture.status === "active",
      ),
    };
  });
}

export async function getPublishedCourse(id: string) {
  const { courses } = await getCollections();
  const normalized = id.trim().toLowerCase();
  let course = /^[\da-f]{24}$/i.test(normalized)
    ? await courses.findOne({ _id: new ObjectId(normalized), status: "active" })
    : null;
  if (!course) {
    const records = await courses.find({ status: "active" }).toArray();
    course = records.find((item) => (item.slug ?? slugify(item.title)) === normalized) ?? null;
  }
  if (!course) throw new AdminError("Course was not found.", 404);
  const serialized = serializeCourse(course);
  return {
    ...serialized,
    lectures: serialized.lectures.filter(
      (lecture) => lecture.status === "active",
    ),
  };
}

function serializeCourseReview(
  review: CourseReviewDocument,
): CourseReviewInfo {
  return {
    id: review._id.toHexString(),
    reviewerName: review.reviewerName,
    rating: review.rating,
    testimonial: review.testimonial ?? "",
    source: review.source,
    status: review.status,
    createdAt: review.createdAt.toISOString(),
  };
}

async function findPublishedCourseForReview(courseIdInput: string) {
  const { courses } = await getCollections();
  const normalized = courseIdInput.trim().toLowerCase();
  let course = /^[\da-f]{24}$/i.test(normalized)
    ? await courses.findOne({
        _id: new ObjectId(normalized),
        status: "active",
      })
    : null;
  if (!course) {
    const records = await courses.find({ status: "active" }).toArray();
    course =
      records.find(
        (item) => (item.slug ?? slugify(item.title)) === normalized,
      ) ?? null;
  }
  if (!course) throw new AdminError("Course was not found.", 404);
  return { course, collections: await getCollections() };
}

async function hasPaidEnrollment(
  userId: ObjectId,
  courseId: ObjectId,
  enrollment: EnrollmentDocument | null,
  orders: Collection<OrderDocument>,
) {
  if (!enrollment) return false;
  return Boolean(
    await orders.findOne(
      {
        _id: enrollment.orderId,
        userId,
        courseId,
        status: "paid",
      },
      { projection: { _id: 1 } },
    ),
  );
}

export async function getPublishedCourseReviews(
  courseIdInput: string,
  userEmail?: string,
) {
  const { course, collections } =
    await findPublishedCourseForReview(courseIdInput);
  const courseId = course._id;
  const [records, aggregate] = await Promise.all([
    collections.courseReviews
      .find({ courseId, status: "approved" })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray(),
    collections.courseReviews
      .aggregate<{ averageRating: number; reviewCount: number }>([
        { $match: { courseId, status: "approved" } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: "$rating" },
            reviewCount: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);
  let canReview = false;
  let viewerReview: CourseReviewInfo | null = null;
  if (userEmail) {
    const user = await collections.users.findOne(
      { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
      { projection: { _id: 1 } },
    );
    if (user) {
      const [enrollment, existingReview] = await Promise.all([
        collections.enrollments.findOne({ userId: user._id, courseId }),
        collections.courseReviews.findOne({
          courseId,
          userId: user._id,
          source: "learner",
        }),
      ]);
      canReview = await hasPaidEnrollment(
        user._id,
        courseId,
        enrollment,
        collections.orders,
      );
      if (existingReview) {
        viewerReview = serializeCourseReview(existingReview);
        canReview = false;
      }
    }
  }
  const summary = aggregate[0];
  return {
    reviews: records.map(serializeCourseReview),
    averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : 0,
    reviewCount: summary?.reviewCount ?? 0,
    canReview,
    viewerReview,
  };
}

export async function submitLearnerCourseReview(
  userEmail: string,
  courseIdInput: string,
  rating: number,
  testimonial: string,
) {
  const { course, collections } =
    await findPublishedCourseForReview(courseIdInput);
  const user = await collections.users.findOne(
    { email: userEmail.toLowerCase(), accountStatus: { $ne: "suspended" } },
    { projection: { _id: 1, name: 1 } },
  );
  if (!user) throw new AdminError("Sign in with an active learner account.", 401);
  const enrollment = await collections.enrollments.findOne({
    userId: user._id,
    courseId: course._id,
  });
  if (
    !(await hasPaidEnrollment(
      user._id,
      course._id,
      enrollment,
      collections.orders,
    ))
  ) {
    throw new AdminError("Only students who purchased this course can review it.", 403);
  }
  const existingReview = await collections.courseReviews.findOne({
    courseId: course._id,
    userId: user._id,
    source: "learner",
  });
  if (existingReview) {
    throw new AdminError("You have already submitted a review for this course.", 409);
  }
  const now = new Date();
  const review: CourseReviewDocument = {
    _id: new ObjectId(),
    courseId: course._id,
    userId: user._id,
    reviewerName: user.name,
    rating,
    ...(testimonial ? { testimonial } : {}),
    source: "learner",
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  try {
    await collections.courseReviews.insertOne(review);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AdminError("You have already submitted a review for this course.", 409);
    }
    throw error;
  }
  return serializeCourseReview(review);
}

export async function listAdminCourseReviews(courseIdInput: string) {
  const { courseReviews, courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  if (!(await courses.findOne({ _id: courseId }, { projection: { _id: 1 } }))) {
    throw new AdminError("Course was not found.", 404);
  }
  const reviews = await courseReviews
    .find({ courseId })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  return reviews.map(serializeCourseReview);
}

export async function addAdminCourseReview(
  courseIdInput: string,
  reviewerName: string,
  rating: number,
  testimonial: string,
) {
  const { courseReviews, courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  if (!(await courses.findOne({ _id: courseId }, { projection: { _id: 1 } }))) {
    throw new AdminError("Course was not found.", 404);
  }
  const now = new Date();
  const review: CourseReviewDocument = {
    _id: new ObjectId(),
    courseId,
    reviewerName,
    rating,
    ...(testimonial ? { testimonial } : {}),
    source: "admin",
    status: "approved",
    createdAt: now,
    updatedAt: now,
  };
  await courseReviews.insertOne(review);
  return serializeCourseReview(review);
}

export async function approveCourseReview(
  courseIdInput: string,
  reviewIdInput: string,
) {
  const { courseReviews } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  if (!/^[\da-f]{24}$/i.test(reviewIdInput)) {
    throw new AdminError("Review was not found.", 404);
  }
  const result = await courseReviews.updateOne(
    {
      _id: new ObjectId(reviewIdInput),
      courseId,
      source: "learner",
    },
    { $set: { status: "approved", updatedAt: new Date() } },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Pending student review was not found.", 404);
  }
}

export async function deleteCourseReview(
  courseIdInput: string,
  reviewIdInput: string,
) {
  const { courseReviews } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  if (!/^[\da-f]{24}$/i.test(reviewIdInput)) {
    throw new AdminError("Review was not found.", 404);
  }
  const result = await courseReviews.deleteOne({
    _id: new ObjectId(reviewIdInput),
    courseId,
  });
  if (result.deletedCount !== 1) {
    throw new AdminError("Review was not found.", 404);
  }
}

function courseObjectId(value: string) {
  if (!/^[\da-f]{24}$/i.test(value)) {
    throw new AdminError("Course was not found.", 404);
  }
  return new ObjectId(value);
}

export async function setCourseStatus(id: string, status: CourseStatus) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(id);
  if (status === "active") {
    const course = await courses.findOne({ _id: courseId });
    if (!course) throw new AdminError("Course was not found.", 404);
    if (
      !course.lectures.some((lecture) => lecture.status === "active") ||
      typeof course.priceAmountMinor !== "number" ||
      !Number.isSafeInteger(course.priceAmountMinor) ||
      course.priceAmountMinor <= 0 ||
      !course.currency ||
      !/^[A-Z]{3}$/.test(course.currency)
    ) {
      throw new AdminError(
        "Add an active lecture and a valid price before publishing this course.",
        409,
      );
    }
  }
  const result = await courses.updateOne(
    { _id: courseId },
    { $set: { status, updatedAt: new Date() } },
  );
  if (result.matchedCount !== 1) throw new AdminError("Course was not found.", 404);
}

export async function addCourseLecture(
  courseIdInput: string,
  lecture: Omit<CourseLecture, "createdAt">,
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const course = await courses.findOne({ _id: courseId });
  if (!course) throw new AdminError("Course was not found.", 404);
  let lectureModuleId = lecture.moduleId;
  if (!lectureModuleId) {
    const existingDefault = (course.modules ?? []).find(
      (module) => module.title.toLowerCase() === "general",
    );
    if (existingDefault) {
      lectureModuleId = existingDefault.id;
    } else {
      const defaultModule: CourseModule = {
        id: randomUUID(),
        title: "General",
        createdAt: new Date(),
      };
      await courses.updateOne(
        { _id: courseId },
        [
          {
            $set: {
              modules: {
                $concatArrays: [
                  { $ifNull: ["$modules", []] },
                  { $literal: [defaultModule] },
                ],
              },
              updatedAt: { $literal: new Date() },
            },
          },
        ],
      );
      lectureModuleId = defaultModule.id;
    }
  } else {
    const moduleExists = (course.modules ?? []).some(
      (module) => module.id === lectureModuleId,
    );
    if (!moduleExists) {
      throw new AdminError("Choose a valid course module.", 404);
    }
  }
  const lectureWithModule = { ...lecture, moduleId: lectureModuleId };
  const now = new Date();
  const result = await courses.updateOne(
    { _id: courseId },
    [
      {
        $set: {
          lectures: {
            $concatArrays: [
              "$lectures",
              { $literal: [{ ...lectureWithModule, createdAt: now }] },
            ],
          },
          updatedAt: { $literal: now },
        },
      },
    ],
  );
  if (result.matchedCount !== 1) throw new AdminError("Course was not found.", 404);
}

export async function addCourseModule(courseIdInput: string, title: string) {
  const { courses } = await getCollections();
  const courseModule: CourseModule = {
    id: randomUUID(),
    title,
    createdAt: new Date(),
  };
  const result = await courses.updateOne(
    { _id: courseObjectId(courseIdInput) },
    [
      {
        $set: {
          modules: {
            $concatArrays: [
              { $ifNull: ["$modules", []] },
              { $literal: [courseModule] },
            ],
          },
          updatedAt: { $literal: new Date() },
        },
      },
    ],
  );
  if (result.matchedCount !== 1) throw new AdminError("Course was not found.", 404);
  return courseModule;
}

export async function updateCourseModule(
  courseIdInput: string,
  moduleId: string,
  title: string,
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const result = await courses.updateOne(
    { _id: courseId, "modules.id": moduleId },
    { $set: { "modules.$.title": title, updatedAt: new Date() } },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Module was not found.", 404);
  }
}

export async function deleteCourseModule(courseIdInput: string, moduleId: string) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const course = await courses.findOne({ _id: courseId });
  if (!course) throw new AdminError("Course was not found.", 404);

  const moduleExists = (course.modules ?? []).some((module) => module.id === moduleId);
  if (!moduleExists) throw new AdminError("Module was not found.", 404);
  if (course.lectures.some((lecture) => lecture.moduleId === moduleId)) {
    throw new AdminError("Move or delete the module lectures before deleting this module.", 409);
  }

  const result = await courses.updateOne(
    { _id: courseId, "modules.id": moduleId },
    [
      {
        $set: {
          modules: {
            $filter: {
              input: { $ifNull: ["$modules", []] },
              as: "module",
              cond: { $ne: ["$$module.id", moduleId] },
            },
          },
          updatedAt: { $literal: new Date() },
        },
      },
    ],
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Module was not found.", 404);
  }
}

export async function updateCourseLecture(
  courseIdInput: string,
  lectureId: string,
  details: {
    title: string;
    description?: string;
    videoId?: string;
    videoUrl?: string;
    durationSeconds?: number;
    thumbnailUrl?: string | null;
    resources?: CourseResource[];
  },
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const setFields = {
    "lectures.$.title": details.title,
    ...(details.description !== undefined
      ? { "lectures.$.description": details.description }
      : {}),
    ...(details.durationSeconds ? { "lectures.$.durationSeconds": details.durationSeconds } : {}),
    ...(details.videoId ? { "lectures.$.videoId": details.videoId } : {}),
    ...(details.videoUrl ? { "lectures.$.videoUrl": details.videoUrl } : {}),
    ...(details.resources ? { "lectures.$.resources": details.resources } : {}),
    updatedAt: new Date(),
  };
  const result =
    details.thumbnailUrl === null
      ? await courses.updateOne(
          { _id: courseId, "lectures.id": lectureId },
          {
            $set: setFields,
            $unset: { "lectures.$.thumbnailUrl": "" },
          },
        )
      : await courses.updateOne(
          { _id: courseId, "lectures.id": lectureId },
          {
            $set: {
              ...setFields,
              ...(details.thumbnailUrl
                ? { "lectures.$.thumbnailUrl": details.thumbnailUrl }
                : {}),
            },
          },
        );
  if (result.matchedCount !== 1) {
    throw new AdminError("Lecture was not found.", 404);
  }
}

export async function deleteCourseLecture(
  courseIdInput: string,
  lectureId: string,
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  const course = await courses.findOne({
    _id: courseId,
    "lectures.id": lectureId,
  });
  if (!course) throw new AdminError("Lecture was not found.", 404);

  const targetLecture = course.lectures.find(
    (lecture) => lecture.id === lectureId,
  );
  const mustKeepAnotherActiveLecture =
    course.status === "active" && targetLecture?.status === "active";
  if (
    mustKeepAnotherActiveLecture &&
    course.lectures.filter((lecture) => lecture.status === "active").length <= 1
  ) {
    throw new AdminError(
      "Archive the course or activate another lecture before deleting its last active lecture.",
      409,
    );
  }

  const result = await courses.updateOne(
    {
      _id: courseId,
      "lectures.id": lectureId,
      ...(mustKeepAnotherActiveLecture
        ? {
            lectures: {
              $elemMatch: {
                id: { $ne: lectureId },
                status: "active",
              },
            },
          }
        : {}),
    },
    [
      {
        $set: {
          lectures: {
            $filter: {
              input: "$lectures",
              as: "lecture",
              cond: { $ne: ["$$lecture.id", lectureId] },
            },
          },
          updatedAt: { $literal: new Date() },
        },
      },
    ],
  );
  if (result.matchedCount !== 1) {
    const currentCourse = await courses.findOne({ _id: courseId });
    const currentLecture = currentCourse?.lectures.find(
      (lecture) => lecture.id === lectureId,
    );
    if (
      currentCourse?.status === "active" &&
      currentLecture?.status === "active" &&
      currentCourse.lectures.filter((lecture) => lecture.status === "active")
        .length <= 1
    ) {
      throw new AdminError(
        "Archive the course or activate another lecture before deleting its last active lecture.",
        409,
      );
    }
    throw new AdminError("Lecture was not found.", 404);
  }
}

export async function setLectureStatus(
  courseIdInput: string,
  lectureId: string,
  status: LectureStatus,
) {
  const { courses } = await getCollections();
  const courseId = courseObjectId(courseIdInput);
  if (status === "inactive") {
    const course = await courses.findOne({
      _id: courseId,
      "lectures.id": lectureId,
    });
    if (!course) throw new AdminError("Lecture was not found.", 404);
    const activeCount = course.lectures.filter(
      (lecture) => lecture.status === "active",
    ).length;
    if (course.status === "active" && activeCount <= 1) {
      throw new AdminError(
        "Make the course inactive before deactivating its last active lecture.",
        409,
      );
    }
  }
  const result = await courses.updateOne(
    {
      _id: courseId,
      "lectures.id": lectureId,
    },
    {
      $set: {
        "lectures.$.status": status,
        updatedAt: new Date(),
      },
    },
  );
  if (result.matchedCount !== 1) {
    throw new AdminError("Lecture was not found.", 404);
  }
}

export function createResourceId() {
  return randomUUID();
}
