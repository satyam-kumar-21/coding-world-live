import { AdminError, type CourseDetails } from "@/lib/admin";

export function readCourseDetails(body: unknown): CourseDetails {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AdminError("Invalid course details.", 400);
  }

  const values = body as Record<string, unknown>;
  const text = (key: string, maxLength: number) => {
    const value = values[key];
    if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
      throw new AdminError(`Enter a valid ${key}.`, 400);
    }
    return value.trim();
  };
  const textList = (key: string) => {
    const value = values[key];
    if (
      !Array.isArray(value) ||
      value.length > 30 ||
      value.some(
        (item) =>
          typeof item !== "string" || item.trim().length === 0 || item.length > 300,
      )
    ) {
      throw new AdminError(`Enter valid ${key}.`, 400);
    }
    return value.map((item: string) => item.trim());
  };

  const rawAmount = values.priceAmount;
  const amount =
    typeof rawAmount === "string" && rawAmount.trim()
      ? Number(rawAmount)
      : Number.NaN;
  if (
    !Number.isFinite(amount) ||
    amount < 1 ||
    amount > 1_000_000 ||
    !/^\d{1,7}(?:\.\d{1,2})?$/.test(String(rawAmount).trim())
  ) {
    throw new AdminError(
      "Enter a course price between 1 and 1,000,000 with up to 2 decimals.",
      400,
    );
  }
  const rawListAmount = values.listPriceAmount;
  const listAmount =
    typeof rawListAmount === "string" && rawListAmount.trim()
      ? Number(rawListAmount)
      : Number.NaN;
  if (
    !Number.isFinite(listAmount) ||
    listAmount < amount ||
    listAmount > 1_000_000 ||
    !/^\d{1,7}(?:\.\d{1,2})?$/.test(String(rawListAmount).trim())
  ) {
    throw new AdminError(
      "Enter a maximum price equal to or above the discounted price.",
      400,
    );
  }
  const discountReasonValue = values.discountReason;
  if (
    discountReasonValue !== undefined &&
    (typeof discountReasonValue !== "string" || discountReasonValue.length > 180)
  ) {
    throw new AdminError("Discount reason must be 180 characters or fewer.", 400);
  }
  const discountReason =
    typeof discountReasonValue === "string" ? discountReasonValue.trim() : "";
  const currency = text("currency", 3).toUpperCase();
  if (!["INR", "USD", "EUR", "GBP"].includes(currency)) {
    throw new AdminError("Choose INR, USD, EUR, or GBP as the course currency.", 400);
  }
  const certificateEnabled = values.certificateEnabled ?? false;
  if (typeof certificateEnabled !== "boolean") {
    throw new AdminError("Choose whether this course awards a certificate.", 400);
  }

  const imageUrlValue = values.imageUrl;
  let imageUrl: string | undefined;
  if (imageUrlValue !== undefined && imageUrlValue !== "") {
    if (typeof imageUrlValue !== "string" || imageUrlValue.length > 2000) {
      throw new AdminError("Enter a valid course image URL.", 400);
    }
    try {
      const parsed = new URL(imageUrlValue);
      if (parsed.protocol !== "https:") throw new Error("HTTPS required");
      imageUrl = parsed.toString();
    } catch {
      throw new AdminError("Course image URL must use HTTPS.", 400);
    }
  }

  return {
    title: text("title", 120),
    subtitle: text("subtitle", 180),
    description: text("description", 5000),
    category: text("category", 80),
    level: text("level", 40),
    language: text("language", 40),
    price: `${amount.toFixed(2)} ${currency}`,
    priceAmountMinor: Math.round(amount * 100),
    listPriceAmountMinor: Math.round(listAmount * 100),
    ...(discountReason ? { discountReason } : {}),
    currency,
    imageUrl,
    certificateEnabled,
    requirements: textList("requirements"),
    learningOutcomes: textList("learningOutcomes"),
  };
}
