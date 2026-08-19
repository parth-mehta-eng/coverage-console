import { redirect } from "next/navigation";

import { getCurrentMembership } from "@/lib/current-membership";
import { listAuditLog } from "@/lib/coverage-requests";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function AuditLogPage() {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/api/auth/signin");
  }
  if (membership.role !== "admin") {
    redirect("/dashboard");
  }

  const entries = await listAuditLog(membership.tenantId);

  return (
    <div>
      <h1 className="text-lg font-semibold text-slate-900">Audit log</h1>
      <p className="mt-1 text-sm text-slate-500">
        Append-only - {membership.tenantName}&apos;s history of who did what,
        when. Admin-only.
      </p>

      {entries.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-sm text-slate-500">No activity recorded yet.</p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between px-4 py-3 text-sm"
            >
              <span className="font-mono text-xs text-slate-700">
                {entry.action}
              </span>
              <span className="text-slate-500">
                {formatDate(entry.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
