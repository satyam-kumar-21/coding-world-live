import "server-only";

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth/minimal";
import { emailOTP } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import nodemailer, { type Transporter } from "nodemailer";

const globalForMongo = globalThis as typeof globalThis & {
  mongoClient?: MongoClient;
  mongoUri?: string;
};

let mailTransport: Transporter | undefined;

function getMongoClient(uri: string) {
  if (globalForMongo.mongoClient && globalForMongo.mongoUri === uri) {
    return globalForMongo.mongoClient;
  }

  globalForMongo.mongoClient = new MongoClient(uri, { maxPoolSize: 10 });
  globalForMongo.mongoUri = uri;
  return globalForMongo.mongoClient;
}

function getMailTransport() {
  if (mailTransport) return mailTransport;

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_APP_PASSWORD;
  const port = Number(process.env.SMTP_PORT ?? "465");

  if (!host || !user || !password) {
    throw new Error("SMTP_HOST, SMTP_USER, and SMTP_APP_PASSWORD are required.");
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  mailTransport = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE !== "false",
    auth: { user, pass: password },
  });
  return mailTransport;
}

function createAuth(mongoUri: string, secret: string, baseURL: string) {
  const client = getMongoClient(mongoUri);
  const database = client.db(process.env.MONGODB_DB || "coding_world");

  return betterAuth({
    appName: "Coding World",
    baseURL,
    secret,
    database: mongodbAdapter(database, { client }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    emailVerification: {
      autoSignInAfterVerification: true,
    },
    user: {
      additionalFields: {
        phone: {
          type: "string",
          required: false,
          input: true,
        },
      },
    },
    plugins: [
      emailOTP({
        sendVerificationOnSignUp: true,
        overrideDefaultEmailVerification: true,
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 5,
        rateLimit: { window: 60, max: 3 },
        storeOTP: "hashed",
        async sendVerificationOTP({ email, otp, type }) {
          const subject =
            type === "email-verification"
              ? "Verify your Coding World email"
              : type === "forget-password"
                ? "Your Coding World password reset code"
                : "Your Coding World sign-in code";
          const purpose =
            type === "email-verification"
              ? "verify your email address"
              : type === "forget-password"
                ? "reset your password"
                : "sign in to your account";
          const user = process.env.SMTP_USER;

          await getMailTransport().sendMail({
            from: process.env.SMTP_FROM || `Coding World <${user}>`,
            to: email,
            subject,
            text: `Use ${otp} to ${purpose}. This code expires in 10 minutes. If you did not request it, you can ignore this email.`,
            html: `<div style="font-family:Arial,sans-serif;background:#08090c;color:#f3f5f8;padding:32px;border-radius:16px"><p style="color:#a4c8ff;font-size:12px;letter-spacing:2px;text-transform:uppercase">Coding World</p><h1 style="font-size:24px">Your verification code</h1><p>Use this code to ${purpose}:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#c7d8ff">${otp}</p><p style="color:#9ca5b3">It expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
          });
        },
      }),
    ],
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (authInstance) return authInstance;

  const mongoUri = process.env.MONGODB_URI;
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;

  if (!mongoUri) throw new Error("MONGODB_URI is not configured.");
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
  }
  if (!baseURL) throw new Error("BETTER_AUTH_URL is not configured.");

  const instance = createAuth(mongoUri, secret, baseURL);
  authInstance = instance;
  return instance;
}
