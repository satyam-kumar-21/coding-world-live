import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { adminSessionCookie, isAdminSessionValid } from "@/lib/admin";

export const metadata: Metadata = {
  title: "Course administration | Coding World",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  if (!isAdminSessionValid(cookieStore.get(adminSessionCookie)?.value)) {
    redirect("/admin/login");
  }
  return <AdminShell>{children}</AdminShell>;
}
