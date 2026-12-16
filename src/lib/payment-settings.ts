import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import type { Collection, Document } from "mongodb";
import {
  AdminError,
  getAdminDatabase,
  type PaymentProvider,
} from "@/lib/admin";

export type PaymentMode = "test" | "live";
export type GatewayCredentials = Record<string, string>;

type EncryptedCredentials = {
  iv: string;
  tag: string;
  ciphertext: string;
};

type PaymentSettingsDocument = Document & {
  _id: "platform";
  activeProvider: PaymentProvider | null;
  mode: PaymentMode;
  providerModes?: Partial<Record<PaymentProvider, PaymentMode>>;
  providers: Partial<Record<PaymentProvider, EncryptedCredentials>>;
  updatedAt: Date;
};

const providerFields: Record<PaymentProvider, string[]> = {
  razorpay: ["keyId", "keySecret", "webhookSecret"],
  stripe: ["publishableKey", "secretKey", "webhookSecret"],
  paypal: ["clientId", "clientSecret", "webhookId"],
};

const globalForPaymentSettings = globalThis as typeof globalThis & {
  paymentSettingsCollection?: Collection<PaymentSettingsDocument>;
};

function getEncryptionKey() {
  const value = process.env.PAYMENT_CONFIG_ENCRYPTION_KEY;
  if (!value || !/^[\da-f]{64}$/i.test(value)) {
    throw new AdminError(
      "Set PAYMENT_CONFIG_ENCRYPTION_KEY to a fresh 32-byte hexadecimal secret before saving payment credentials.",
      503,
    );
  }
  return Buffer.from(value, "hex");
}

function encryptCredentials(credentials: GatewayCredentials): EncryptedCredentials {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(credentials), "utf8"),
    cipher.final(),
  ]);
  return {
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
  };
}

function decryptCredentials(encrypted: EncryptedCredentials): GatewayCredentials {
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(encrypted.iv, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(encrypted.tag, "base64url"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(encrypted.ciphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
    const parsed: unknown = JSON.parse(plain);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed) ||
      Object.values(parsed).some((value) => typeof value !== "string")
    ) {
      throw new Error("Stored provider credentials have an invalid shape.");
    }
    return parsed as GatewayCredentials;
  } catch (error) {
    if (error instanceof AdminError) throw error;
    console.error(
      "Payment credential decryption failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    throw new AdminError(
      "Saved payment credentials could not be decrypted. Check PAYMENT_CONFIG_ENCRYPTION_KEY.",
      503,
    );
  }
}

async function getCollection() {
  const database = await getAdminDatabase();
  globalForPaymentSettings.paymentSettingsCollection ??=
    database.collection<PaymentSettingsDocument>("cw_payment_settings");
  return globalForPaymentSettings.paymentSettingsCollection;
}

async function getDocument() {
  const collection = await getCollection();
  return collection.findOne({ _id: "platform" });
}

function mask(value: string | undefined) {
  if (!value) return "";
  return value.length < 8 ? "••••" : `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

export async function getAdminPaymentSettings() {
  const document = await getDocument();
  const providers = {} as Record<
    PaymentProvider,
    { configured: boolean; identifier: string }
  >;
  for (const provider of ["razorpay", "stripe", "paypal"] as const) {
    const encrypted = document?.providers[provider];
    const credentials = encrypted ? decryptCredentials(encrypted) : {};
    const identifier =
      provider === "razorpay"
        ? credentials.keyId
        : provider === "stripe"
          ? credentials.publishableKey
          : credentials.clientId;
    providers[provider] = {
      configured: Boolean(
        encrypted &&
          providerFields[provider].every((field) => credentials[field]?.trim()),
      ),
      identifier: mask(identifier),
    };
  }
  return {
    activeProvider: document?.activeProvider ?? null,
    mode:
      (document?.activeProvider &&
        document.providerModes?.[document.activeProvider]) ??
      document?.mode ??
      "test",
    providers,
    encryptionReady: /^[\da-f]{64}$/i.test(
      process.env.PAYMENT_CONFIG_ENCRYPTION_KEY ?? "",
    ),
  };
}

export async function saveAdminPaymentSettings(input: {
  provider: PaymentProvider;
  mode: PaymentMode;
  credentials: GatewayCredentials;
}) {
  if (!providerFields[input.provider]) {
    throw new AdminError("Choose a supported payment provider.", 400);
  }
  if (input.mode !== "test" && input.mode !== "live") {
    throw new AdminError("Choose test or live mode.", 400);
  }

  const collection = await getCollection();
  const current = await collection.findOne({ _id: "platform" });
  const currentEncrypted = current?.providers[input.provider];
  const credentials = currentEncrypted
    ? decryptCredentials(currentEncrypted)
    : {};

  for (const field of providerFields[input.provider]) {
    const value = input.credentials[field];
    if (value !== undefined) {
      if (typeof value !== "string" || value.length > 2048) {
        throw new AdminError(`Invalid ${field} value.`, 400);
      }
      if (value.trim()) credentials[field] = value.trim();
    }
  }
  if (providerFields[input.provider].some((field) => !credentials[field]?.trim())) {
    throw new AdminError(
      `Add all required ${input.provider} credentials before activating this gateway.`,
      400,
    );
  }

  const providers = { ...(current?.providers ?? {}) };
  providers[input.provider] = encryptCredentials(credentials);
  await collection.updateOne(
    { _id: "platform" },
    {
      $set: {
        activeProvider: input.provider,
        mode: input.mode,
        providerModes: {
          ...(current?.providerModes ?? {}),
          [input.provider]: input.mode,
        },
        providers,
        updatedAt: new Date(),
      },
      $setOnInsert: { _id: "platform" },
    },
    { upsert: true },
  );
  return getAdminPaymentSettings();
}

export async function getProviderCredentials(provider: PaymentProvider) {
  const document = await getDocument();
  const encrypted = document?.providers[provider];
  if (!encrypted) {
    throw new AdminError(`${provider} payment credentials are not configured.`, 503);
  }
  const credentials = decryptCredentials(encrypted);
  if (providerFields[provider].some((field) => !credentials[field]?.trim())) {
    throw new AdminError(`${provider} payment credentials are incomplete.`, 503);
  }
  return {
    provider,
    mode: document?.providerModes?.[provider] ?? document?.mode ?? "test",
    credentials,
  };
}

export async function getActiveProviderCredentials() {
  const document = await getDocument();
  if (!document?.activeProvider) {
    throw new AdminError(
      "No payment provider is active. Configure one in Admin → Payments.",
      503,
    );
  }
  const encrypted = document.providers[document.activeProvider];
  if (!encrypted) {
    throw new AdminError(
      "The active payment provider has no saved credentials.",
      503,
    );
  }
  const credentials = decryptCredentials(encrypted);
  if (
    providerFields[document.activeProvider].some(
      (field) => !credentials[field]?.trim(),
    )
  ) {
    throw new AdminError("The active payment credentials are incomplete.", 503);
  }
  return {
    provider: document.activeProvider,
    mode:
      document.providerModes?.[document.activeProvider] ??
      document.mode ??
      "test",
    credentials,
  };
}
