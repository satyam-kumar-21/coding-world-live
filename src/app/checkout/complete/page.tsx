import { CheckoutComplete } from "@/components/courses/checkout-status";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Complete checkout | Coding World",
  description: "Confirm your course purchase with Coding World.",
  path: "/checkout/complete",
  noIndex: true,
});

export default async function CheckoutCompletePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const value = (key: string) => {
    const item = query[key];
    return typeof item === "string" ? item : "";
  };
  return <CheckoutComplete orderId={value("orderId")} provider={value("provider")} sessionId={value("session_id")} paypalOrderId={value("token")} />;
}
