import { redirect } from "next/navigation";

import { getCurrentMembership } from "@/lib/current-membership";

import { submitCoverageRequestAction } from "../actions";

export default async function NewRequestPage() {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/api/auth/signin");
  }
  // Not just a hidden nav link - a member who navigates here directly, or POSTs the form action
  // URL by hand, is redirected server-side. submitCoverageRequestAction() enforces the same check
  // again on submit, so there are two independent places this has to be bypassed, not one.
  if (membership.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-lg font-semibold text-slate-900">
        New coverage request
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Recorded and audit-logged immediately. coverage-copilot&apos;s retrieval
        API isn&apos;t wired up yet (see this project&apos;s README) - the
        request is saved as{" "}
        <span className="font-mono text-xs">pending retrieval</span> until it
        is.
      </p>

      <form action={submitCoverageRequestAction} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="procedureDescription"
            className="block text-sm font-medium text-slate-700"
          >
            Procedure
          </label>
          <input
            id="procedureDescription"
            name="procedureDescription"
            type="text"
            required
            placeholder="Hyperbaric oxygen therapy"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="clinicalScenario"
            className="block text-sm font-medium text-slate-700"
          >
            Clinical scenario
          </label>
          <textarea
            id="clinicalScenario"
            name="clinicalScenario"
            required
            rows={4}
            placeholder="Diabetic foot wound, Wagner grade III, failed standard wound therapy"
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Submit request
        </button>
      </form>
    </div>
  );
}
