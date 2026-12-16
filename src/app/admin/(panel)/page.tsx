import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminOverview } from "@/components/admin/admin-overview";
import { adminSessionCookie, isAdminSessionValid } from "@/lib/admin";

export default async function AdminPage() {
  const cookieStore = await cookies();
  if (!isAdminSessionValid(cookieStore.get(adminSessionCookie)?.value)) {
    redirect("/admin/login");
  }
  return <AdminOverview />;
}
