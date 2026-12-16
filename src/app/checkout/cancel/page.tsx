import { CheckoutCancelled } from "@/components/courses/checkout-status";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Checkout cancelled | Coding World",
  description: "Your course checkout was cancelled.",
  path: "/checkout/cancel",
  noIndex: true,
});

export default async function CheckoutCancelledPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const orderId = typeof query.orderId === "string" ? query.orderId : "";
  return <CheckoutCancelled orderId={orderId} />;
}
