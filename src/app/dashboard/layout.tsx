import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { signOut } from "@/lib/auth";
import { getCurrentMembership } from "@/lib/current-membership";

import { DashboardNav } from "./nav";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/api/auth/signin");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-baseline gap-3">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              coverage-console
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-sm text-slate-600">
              {membership.tenantName}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                membership.role === "admin"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {membership.role}
            </span>
            <span className="text-sm text-slate-500">
              {membership.userEmail}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/api/auth/signin" });
              }}
            >
              <button
                type="submit"
                className="text-sm font-medium text-slate-500 hover:text-slate-900"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
        <DashboardNav isAdmin={membership.role === "admin"} />
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
