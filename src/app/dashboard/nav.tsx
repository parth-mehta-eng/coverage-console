"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function NavLink({ href, children }: { href: string; children: string }) {
  const pathname = usePathname();
  const active = pathname === href;
  return (
    <Link
      href={href}
      className={`border-b-2 py-3 text-sm font-medium ${
        active
          ? "border-indigo-600 text-slate-900"
          : "border-transparent text-slate-500 hover:text-slate-900"
      }`}
    >
      {children}
    </Link>
  );
}

export function DashboardNav({ isAdmin }: { isAdmin: boolean }) {
  return (
    <nav className="mx-auto flex max-w-5xl gap-6 px-6">
      <NavLink href="/dashboard">Requests</NavLink>
      {isAdmin && (
        <>
          <NavLink href="/dashboard/new">New Request</NavLink>
          <NavLink href="/dashboard/audit">Audit Log</NavLink>
        </>
      )}
    </nav>
  );
}
