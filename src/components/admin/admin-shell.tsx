"use client";

import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronRight,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

const navigation = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Courses", href: "/admin/courses", icon: BookOpen },
  { label: "Learners", href: "/admin/learners", icon: Users },
  { label: "Orders", href: "/admin/orders", icon: CreditCard },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { label: "Payments", href: "/admin/settings/payments", icon: Settings },
];

const pageTitles: Record<string, string> = {
  "/admin": "Overview",
  "/admin/courses": "Course studio",
  "/admin/learners": "Learners",
  "/admin/orders": "Orders",
  "/admin/reports": "Reports",
  "/admin/settings/payments": "Payment settings",
};

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");

  async function signOut() {
    setNotice("");
    try {
      const response = await fetch("/api/admin/login", { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Could not sign out. Please try again.");
      }
      router.push("/admin/login");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not sign out. Please try again.",
      );
    }
  }

  return (
    <div className="lms-admin">
      {sidebarOpen && (
        <button
          aria-label="Close admin navigation"
          className="admin-mobile-backdrop"
          onClick={() => setSidebarOpen(false)}
          type="button"
        />
      )}
      <aside className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <Link className="admin-brand" href="/admin" onClick={() => setSidebarOpen(false)}>
          <span className="admin-brand-mark"><GraduationCap size={21} /></span>
          <span><strong>Coding World</strong><small>LEARNING CONSOLE</small></span>
        </Link>
        <span className="admin-nav-label">WORKSPACE</span>
        <nav aria-label="Admin navigation" className="admin-nav">
          {navigation.map(({ href, icon: Icon, label }) => {
            const active =
              pathname === href ||
              (href !== "/admin" && pathname.startsWith(`${href}/`));
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`admin-nav-link${active ? " is-active" : ""}`}
                href={href}
                key={href}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon aria-hidden="true" size={18} />
                <span>{label}</span>
                {active && <ChevronRight className="admin-nav-chevron" size={15} />}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-bottom">
          <span className="admin-live-dot" />
          <span>Admin workspace</span>
          <Activity aria-hidden="true" size={15} />
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
            className="admin-menu-toggle"
            onClick={() => setSidebarOpen((open) => !open)}
            type="button"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="admin-breadcrumb">
            <span>Admin</span><ChevronRight size={14} /><strong>{pageTitles[pathname] ?? "Workspace"}</strong>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-topbar-status"><span /> Platform workspace</span>
            <button
              className="admin-signout"
              onClick={() => void signOut()}
              type="button"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="admin-content">
          {notice && <p className="admin-inline-error" role="alert">{notice}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
