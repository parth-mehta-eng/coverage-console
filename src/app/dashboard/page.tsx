import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentMembership } from "@/lib/current-membership";
import { listCoverageRequests } from "@/lib/coverage-requests";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function RequestsPage() {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/api/auth/signin");
  }

  const requests = await listCoverageRequests(membership.tenantId);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Coverage requests
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-500">
            Every request submitted by {membership.tenantName} - visible only to
            this tenant, enforced by row-level security, not just this filter.
          </p>
        </div>
        {membership.role === "admin" && (
          <Link
            href="/dashboard/new"
            className="shrink-0 rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            New request
          </Link>
        )}
      </div>

      {requests.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-sm text-slate-500">No coverage requests yet.</p>
          {membership.role === "admin" ? (
            <Link
              href="/dashboard/new"
              className="mt-3 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              Submit the first one
            </Link>
          ) : (
            <p className="mt-1 text-sm text-slate-400">
              Ask a tenant admin to submit one.
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Procedure</th>
                <th className="px-4 py-3">Clinical scenario</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((request) => (
                <tr key={request.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {request.procedureDescription}
                  </td>
                  <td className="max-w-md truncate px-4 py-3 text-slate-600">
                    {request.clinicalScenario}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      pending retrieval
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                    {formatDate(request.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
