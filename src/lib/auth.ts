import "server-only";

import {
  createHmac,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import {
  MongoClient,
  MongoServerError,
  ObjectId,
  type Collection,
  type Document,
} from "mongodb";
import nodemailer, { type Transporter } from "nodemailer";

const SESSION_COOKIE = "coding_world_session";
const OTP_LIFETIME_MS = 10 * 60 * 1000;
const RESET_TOKEN_LIFETIME_MS = 5 * 60 * 1000;
const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
const MAX_OTP_ATTEMPTS = 5;

export type AuthUser = {
  name: string;
  email: string;
  phone?: string;
};

type PendingUser = {
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
};

type UserDocument = Document & {
  _id: ObjectId;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  emailVerifiedAt: Date;
  accountStatus?: "active" | "suspended";
  authVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

type ChallengeDocument = Document & {
  _id: string;
  kind: "registration" | "password-reset";
  email: string;
  status: "pending" | "verified" | "consuming";
  otpHash?: string;
  resetTokenHash?: string;
  attempts: number;
  expiresAt: Date;
  pendingUser?: PendingUser;
  createdAt: Date;
  updatedAt: Date;
};

type SessionDocument = Document & {
  _id: string;
  userId: ObjectId;
  authVersion: number;
  expiresAt: Date;
  createdAt: Date;
};

type RateLimitDocument = Document & {
  _id: string;
  count: number;
  expiresAt: Date;
};

type AuthCollections = {
  users: Collection<UserDocument>;
  challenges: Collection<ChallengeDocument>;
  sessions: Collection<SessionDocument>;
  rateLimits: Collection<RateLimitDocument>;
};

const globalForAuth = globalThis as typeof globalThis & {
  authMongoClient?: MongoClient;
  authMongoClientPromise?: Promise<MongoClient>;
  authMongoUri?: string;
  authIndexesKey?: string;
  authIndexesPromise?: Promise<void>;
};

let mailTransport: Transporter | undefined;
let dummyPasswordHash: Promise<string> | undefined;

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new AuthError(
      "Authentication is not configured. Set AUTH_SECRET to a random value of at least 32 characters.",
      503,
    );
  }
  return secret;
}

function digest(value: string) {
  return createHmac("sha256", getSecret()).update(value).digest("hex");
}

function safeHexEqual(left: string, right: string) {
  if (!/^[\da-f]{64}$/i.test(left) || !/^[\da-f]{64}$/i.test(right)) {
    return false;
  }
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

async function getCollections(): Promise<AuthCollections> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new AuthError("MongoDB is not configured.", 503);
  }

  let clientPromise = globalForAuth.authMongoClientPromise;
  if (!clientPromise || globalForAuth.authMongoUri !== uri) {
    const client = new MongoClient(uri, { maxPoolSize: 10 });
    globalForAuth.authMongoClient = client;
    globalForAuth.authMongoUri = uri;
    clientPromise = client.connect();
    globalForAuth.authMongoClientPromise = clientPromise;
    globalForAuth.authIndexesPromise = undefined;
  }

  let client: MongoClient;
  try {
    client = await clientPromise;
  } catch (error) {
    if (globalForAuth.authMongoClientPromise === clientPromise) {
      globalForAuth.authMongoClientPromise = undefined;
      globalForAuth.authMongoClient = undefined;
      globalForAuth.authMongoUri = undefined;
    }
    console.error(
      "MongoDB connection failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    throw new AuthError(
      "Could not reach MongoDB. Check that the Atlas cluster is active, the database credentials are valid, and your IP is allowed.",
      503,
    );
  }

  const database = client.db(process.env.MONGODB_DB || "coding_world");
  const indexKey = `${uri}:${database.databaseName}`;
  if (
    !globalForAuth.authIndexesPromise ||
    globalForAuth.authIndexesKey !== indexKey
  ) {
    globalForAuth.authIndexesKey = indexKey;
    globalForAuth.authIndexesPromise = Promise.all([
      database
        .collection<UserDocument>("cw_users")
        .createIndex({ email: 1 }, { unique: true }),
      database
        .collection<ChallengeDocument>("cw_auth_challenges")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      database
        .collection<SessionDocument>("cw_auth_sessions")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      database
        .collection<RateLimitDocument>("cw_auth_rate_limits")
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        globalForAuth.authIndexesPromise = undefined;
        throw error;
      });
  }
  await globalForAuth.authIndexesPromise;

  return {
    users: database.collection<UserDocument>("cw_users"),
    challenges: database.collection<ChallengeDocument>("cw_auth_challenges"),
    sessions: database.collection<SessionDocument>("cw_auth_sessions"),
    rateLimits: database.collection<RateLimitDocument>("cw_auth_rate_limits"),
  };
}

function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError("Enter a valid email address.", 400);
  }
  return email;
}

function validatePassword(password: string) {
  if (password.length < 8 || password.length > 128) {
    throw new AuthError("Password must be between 8 and 128 characters.", 400);
  }
}

function derivePasswordKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derivePasswordKey(password, salt);
  return `${salt.toString("hex")}.${key.toString("hex")}`;
}

async function verifyPassword(password: string, storedHash: string) {
  const [saltHex, keyHex, extra] = storedHash.split(".");
  if (
    extra !== undefined ||
    !saltHex ||
    !keyHex ||
    !/^[\da-f]{32}$/i.test(saltHex) ||
    !/^[\da-f]{128}$/i.test(keyHex)
  ) {
    return false;
  }

  const expected = Buffer.from(keyHex, "hex");
  const actual = await derivePasswordKey(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(expected, actual);
}

function getMailer() {
  if (mailTransport) return mailTransport;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_APP_PASSWORD;
  const port = Number(process.env.SMTP_PORT ?? "465");
  const secure = process.env.SMTP_SECURE !== "false";

  if (!host || !user || !password) {
    throw new AuthError("Email delivery is not configured.", 503);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new AuthError("Email delivery configuration is invalid.", 503);
  }

  mailTransport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass: password },
  });
  return mailTransport;
}

async function sendOtpEmail(
  email: string,
  otp: string,
  kind: "registration" | "password-reset",
) {
  const purpose =
    kind === "registration" ? "verify your email address" : "reset your password";
  const subject =
    kind === "registration"
      ? "Verify your Coding World email"
      : "Your Coding World password reset code";

  try {
    await getMailer().sendMail({
      from: process.env.SMTP_FROM || `Coding World <${process.env.SMTP_USER}>`,
      to: email,
      subject,
      text: `Use ${otp} to ${purpose}. This code expires in 10 minutes. If you did not request it, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;background:#08090c;color:#f3f5f8;padding:32px;border-radius:16px"><p style="color:#a4c8ff;font-size:12px;letter-spacing:2px;text-transform:uppercase">Coding World</p><h1 style="font-size:24px">Your verification code</h1><p>Use this code to ${purpose}:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#c7d8ff">${otp}</p><p style="color:#9ca5b3">It expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
    });
  } catch (error) {
    console.error(
      "Email OTP delivery failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    if (error instanceof AuthError) throw error;
    throw new AuthError(
      "Could not send the verification email. Check SMTP settings and try again.",
      503,
    );
  }
}

function createOtp() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function challengeId(kind: ChallengeDocument["kind"], email: string) {
  return digest(`challenge:${kind}:${email}`);
}

function otpDigest(
  kind: ChallengeDocument["kind"],
  email: string,
  otp: string,
) {
  return digest(`otp:${kind}:${email}:${otp}`);
}

async function incrementRateLimit(
  rateLimits: Collection<RateLimitDocument>,
  scope: string,
  limit: number,
) {
  const now = Date.now();
  const bucket = Math.floor(now / 60_000);
  const id = digest(`rate:${scope}:${bucket}`);
  const filter = { _id: id };
  const increment = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date((bucket + 2) * 60_000) },
  };

  try {
    await rateLimits.updateOne(filter, increment, { upsert: true });
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) {
      throw error;
    }
    await rateLimits.updateOne(filter, { $inc: { count: 1 } });
  }

  const entry = await rateLimits.findOne(filter);
  if (!entry) throw new Error("Unable to record authentication rate limit.");
  if (entry.count > limit) {
    throw new AuthError("Too many attempts. Wait a minute and try again.", 429);
  }
}

async function applyRateLimit(
  rateLimits: Collection<RateLimitDocument>,
  scope: string,
  email: string,
  request: Request,
  emailLimit: number,
  ipLimit: number,
) {
  await incrementRateLimit(rateLimits, `${scope}:email:${email}`, emailLimit);
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "";
  if (ip) await incrementRateLimit(rateLimits, `${scope}:ip:${ip}`, ipLimit);
}

async function saveChallenge(
  collections: AuthCollections,
  kind: ChallengeDocument["kind"],
  email: string,
  pendingUser?: PendingUser,
) {
  const now = new Date();
  const otp = createOtp();
  const setFields = {
    kind,
    email,
    status: "pending" as const,
    otpHash: otpDigest(kind, email, otp),
    attempts: 0,
    expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
    updatedAt: now,
    ...(pendingUser ? { pendingUser } : {}),
  };

  await collections.challenges.updateOne(
    { _id: challengeId(kind, email) },
    {
      $set: setFields,
      $setOnInsert: { createdAt: now },
      $unset: { resetTokenHash: "", verifiedAt: "", claimId: "" },
    },
    { upsert: true },
  );
  await sendOtpEmail(email, otp, kind);
}

async function consumeOtpChallenge(
  collections: AuthCollections,
  kind: ChallengeDocument["kind"],
  email: string,
  otp: string,
  request: Request,
) {
  await applyRateLimit(
    collections.rateLimits,
    `verify:${kind}`,
    email,
    request,
    10,
    30,
  );

  const id = challengeId(kind, email);
  const now = new Date();
  const attempt = await collections.challenges.updateOne(
    {
      _id: id,
      kind,
      status: "pending",
      expiresAt: { $gt: now },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
    },
    { $inc: { attempts: 1 } },
  );
  if (attempt.modifiedCount !== 1) {
    throw new AuthError("That code is invalid or has expired.", 400);
  }

  const challenge = await collections.challenges.findOne({
    _id: id,
    kind,
    status: "pending",
    expiresAt: { $gt: now },
  });
  if (
    !challenge?.otpHash ||
    !safeHexEqual(challenge.otpHash, otpDigest(kind, email, otp))
  ) {
    throw new AuthError("That code is invalid or has expired.", 400);
  }
  return challenge;
}

function toAuthUser(user: UserDocument): AuthUser {
  return {
    name: user.name,
    email: user.email,
    ...(user.phone ? { phone: user.phone } : {}),
  };
}

async function createSession(
  collections: AuthCollections,
  user: UserDocument,
) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await collections.sessions.insertOne({
    _id: digest(`session:${token}`),
    userId: user._id,
    authVersion: user.authVersion,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_LIFETIME_SECONDS * 1000),
  });
  return token;
}

export const authSessionCookie = SESSION_COOKIE;
export const authSessionLifetimeSeconds = SESSION_LIFETIME_SECONDS;

export async function beginRegistration(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}, request: Request) {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const phone = input.phone?.trim();
  if (!name || name.length > 100) {
    throw new AuthError("Enter a name under 100 characters.", 400);
  }
  if (phone && phone.length > 30) {
    throw new AuthError("Phone number must be 30 characters or fewer.", 400);
  }
  validatePassword(input.password);

  const collections = await getCollections();
  await applyRateLimit(collections.rateLimits, "registration", email, request, 3, 15);
  if (await collections.users.findOne({ email }, { projection: { _id: 1 } })) {
    throw new AuthError(
      "An account already exists for this email. Sign in or reset its password.",
      409,
    );
  }

  const pendingUser: PendingUser = {
    name,
    email,
    ...(phone ? { phone } : {}),
    passwordHash: await hashPassword(input.password),
  };
  await saveChallenge(collections, "registration", email, pendingUser);
}

export async function resendRegistrationOtp(emailInput: string, request: Request) {
  const email = normalizeEmail(emailInput);
  const collections = await getCollections();
  await applyRateLimit(collections.rateLimits, "registration", email, request, 3, 15);

  if (await collections.users.findOne({ email }, { projection: { _id: 1 } })) {
    throw new AuthError("This email is already verified. Sign in instead.", 409);
  }
  const challenge = await collections.challenges.findOne({
    _id: challengeId("registration", email),
    kind: "registration",
    status: "pending",
    expiresAt: { $gt: new Date() },
  });
  if (!challenge?.pendingUser) {
    throw new AuthError("The registration code expired. Start registration again.", 400);
  }

  await saveChallenge(collections, "registration", email, challenge.pendingUser);
}

export async function verifyRegistrationOtp(
  emailInput: string,
  otp: string,
  request: Request,
) {
  const email = normalizeEmail(emailInput);
  if (!/^\d{6}$/.test(otp)) {
    throw new AuthError("Enter the 6-digit code from your email.", 400);
  }
  const collections = await getCollections();
  const challenge = await consumeOtpChallenge(
    collections,
    "registration",
    email,
    otp,
    request,
  );
  if (!challenge.pendingUser) {
    throw new AuthError("Registration expired. Start again.", 400);
  }

  const claimId = randomBytes(16).toString("hex");
  const claim = await collections.challenges.updateOne(
    {
      _id: challenge._id,
      kind: "registration",
      status: "pending",
      otpHash: challenge.otpHash,
      expiresAt: { $gt: new Date() },
    },
    { $set: { status: "consuming", claimId } },
  );
  if (claim.modifiedCount !== 1) {
    throw new AuthError("That code is invalid or has expired.", 400);
  }

  const now = new Date();
  const pending = challenge.pendingUser;
  const userDocument: UserDocument = {
    _id: new ObjectId(),
    name: pending.name,
    email: pending.email,
    ...(pending.phone ? { phone: pending.phone } : {}),
    passwordHash: pending.passwordHash,
    emailVerifiedAt: now,
    accountStatus: "active",
    authVersion: 0,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await collections.users.insertOne(userDocument);
  } catch (error) {
    await collections.challenges.deleteOne({
      _id: challenge._id,
      status: "consuming",
      claimId,
    });
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AuthError(
        "An account already exists for this email. Sign in instead.",
        409,
      );
    }
    throw error;
  }

  await collections.challenges.deleteOne({
    _id: challenge._id,
    status: "consuming",
    claimId,
  });
  const sessionToken = await createSession(collections, userDocument);
  return { user: toAuthUser(userDocument), sessionToken };
}

export async function signIn(
  emailInput: string,
  password: string,
  request: Request,
) {
  const email = normalizeEmail(emailInput);
  if (!password || password.length > 128) {
    throw new AuthError("Email or password is incorrect.", 401);
  }
  const collections = await getCollections();
  await applyRateLimit(collections.rateLimits, "sign-in", email, request, 10, 30);
  const user = await collections.users.findOne({ email });

  if (!user) {
    dummyPasswordHash ??= hashPassword(randomBytes(32).toString("base64url"));
    await verifyPassword(password, await dummyPasswordHash);
    throw new AuthError("Email or password is incorrect.", 401);
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AuthError("Email or password is incorrect.", 401);
  }
  if (user.accountStatus === "suspended") {
    throw new AuthError("This account is currently suspended.", 403);
  }

  const sessionToken = await createSession(collections, user);
  return { user: toAuthUser(user), sessionToken };
}

export async function requestPasswordResetOtp(
  emailInput: string,
  request: Request,
) {
  const email = normalizeEmail(emailInput);
  const collections = await getCollections();
  await applyRateLimit(collections.rateLimits, "password-reset", email, request, 3, 15);
  const user = await collections.users.findOne(
    { email },
    { projection: { _id: 1 } },
  );
  if (!user) return;

  await saveChallenge(collections, "password-reset", email);
}

export async function verifyPasswordResetOtp(
  emailInput: string,
  otp: string,
  request: Request,
) {
  const email = normalizeEmail(emailInput);
  if (!/^\d{6}$/.test(otp)) {
    throw new AuthError("Enter the 6-digit code from your email.", 400);
  }
  const collections = await getCollections();
  const challenge = await consumeOtpChallenge(
    collections,
    "password-reset",
    email,
    otp,
    request,
  );
  const resetToken = randomBytes(32).toString("base64url");
  const now = new Date();
  const verified = await collections.challenges.updateOne(
    {
      _id: challenge._id,
      kind: "password-reset",
      status: "pending",
      otpHash: challenge.otpHash,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        status: "verified",
        resetTokenHash: digest(`reset:${resetToken}`),
        expiresAt: new Date(now.getTime() + RESET_TOKEN_LIFETIME_MS),
        updatedAt: now,
      },
      $unset: { otpHash: "" },
    },
  );
  if (verified.modifiedCount !== 1) {
    throw new AuthError("That code is invalid or has expired.", 400);
  }
  return resetToken;
}

export async function resetPassword(
  emailInput: string,
  resetToken: string,
  password: string,
  request: Request,
) {
  const email = normalizeEmail(emailInput);
  validatePassword(password);
  if (!/^[\da-zA-Z_-]{40,60}$/.test(resetToken)) {
    throw new AuthError("The reset session expired. Request a new code.", 400);
  }

  const collections = await getCollections();
  await applyRateLimit(collections.rateLimits, "reset-password", email, request, 5, 15);
  const id = challengeId("password-reset", email);
  const tokenHash = digest(`reset:${resetToken}`);
  const now = new Date();
  const challenge = await collections.challenges.findOne({
    _id: id,
    kind: "password-reset",
    status: "verified",
    resetTokenHash: tokenHash,
    expiresAt: { $gt: now },
  });
  if (!challenge) {
    throw new AuthError("The reset session expired. Request a new code.", 400);
  }

  const passwordHash = await hashPassword(password);
  const claim = await collections.challenges.updateOne(
    {
      _id: id,
      kind: "password-reset",
      status: "verified",
      resetTokenHash: tokenHash,
      expiresAt: { $gt: new Date() },
    },
    { $set: { status: "consuming", updatedAt: new Date() } },
  );
  if (claim.modifiedCount !== 1) {
    throw new AuthError("The reset session expired. Request a new code.", 400);
  }

  const updated = await collections.users.updateOne(
    { email },
    {
      $set: { passwordHash, updatedAt: new Date() },
      $inc: { authVersion: 1 },
    },
  );
  if (updated.modifiedCount !== 1) {
    await collections.challenges.deleteOne({ _id: id, status: "consuming" });
    throw new AuthError("No account exists for this email.", 404);
  }
  await collections.challenges.deleteOne({ _id: id, status: "consuming" });
}

export async function getSessionUser(
  token: string | undefined,
): Promise<AuthUser | null> {
  if (!token || token.length > 100) return null;
  const collections = await getCollections();
  const session = await collections.sessions.findOne({
    _id: digest(`session:${token}`),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await collections.users.findOne({ _id: session.userId });
  if (
    !user ||
    user.authVersion !== session.authVersion ||
    user.accountStatus === "suspended"
  ) {
    return null;
  }
  return toAuthUser(user);
}

export async function endSession(token: string | undefined) {
  if (!token || token.length > 100) return;
  const collections = await getCollections();
  await collections.sessions.deleteOne({
    _id: digest(`session:${token}`),
  });
}
