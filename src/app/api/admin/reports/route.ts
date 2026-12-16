import { NextRequest, NextResponse } from "next/server";
import {
  AdminError,
  adminSessionCookie,
  getAdminOverview,
  isAdminSessionValid,
  listAdminOrders,
} from "@/lib/admin";

export const runtime = "nodejs";

function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  if (!isAdminSessionValid(request.cookies.get(adminSessionCookie)?.value)) {
    return NextResponse.json({ message: "Sign in to view reports." }, { status: 401 });
  }
  try {
    const [overview, orders] = await Promise.all([
      getAdminOverview(),
      listAdminOrders(),
    ]);
    if (request.nextUrl.searchParams.get("format") === "csv") {
      const rows = [
        ["Order ID", "Learner", "Email", "Course", "Amount minor units", "Currency", "Status", "Provider", "Created at"],
        ...orders.map((order) => [
          order._id,
          order.userName,
          order.userEmail,
          order.courseTitle,
          order.amount,
          order.currency,
          order.status,
          order.provider,
          new Date(order.createdAt).toISOString(),
        ]),
      ];
      const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
      return new NextResponse(csv, {
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="coding-world-orders.csv"',
        },
      });
    }
    return NextResponse.json(
      { overview, orders: orders.slice(0, 100) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error(
      "Admin reports request failed:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json({ message: "Could not prepare reports." }, { status: 503 });
  }
}
