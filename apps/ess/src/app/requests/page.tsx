"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type WorkflowRequestSummary } from "@/lib/api";

const STATUS_COLOR: Record<string, string> = {
  SUBMITTED: "var(--color-ink-dim)",
  IN_APPROVAL: "var(--color-ink-dim)",
  APPROVED: "var(--color-accent-strong)",
  REJECTED: "var(--color-red)",
  CANCELLED: "var(--color-ink-dim)",
};

function describePayload(req: WorkflowRequestSummary): string {
  const p = req.payload;
  if (req.requestType === "LEAVE") {
    return `${p.days ?? "?"} day(s), ${String(p.startDate ?? "").slice(0, 10)} → ${String(p.endDate ?? "").slice(0, 10)}`;
  }
  if (req.requestType === "OVERTIME") {
    return `${p.hours ?? "?"}h on ${String(p.date ?? "").slice(0, 10)}`;
  }
  return "";
}

export default function RequestsPage() {
  const { ready } = useAuthGuard();
  const [requests, setRequests] = useState<WorkflowRequestSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    api
      .get<WorkflowRequestSummary[]>("/workflow/requests/mine")
      .then(setRequests)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load your requests"));
  }, [ready]);

  if (!ready) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold">My Requests</h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Everything you&apos;ve submitted through Leave and Overtime.
        </p>
      </div>

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}

      <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--color-bg)" }}>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium">Details</th>
              <th className="px-4 py-2 font-medium">Submitted</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr>
                <td className="px-4 py-3" colSpan={4} style={{ color: "var(--color-ink-dim)" }}>
                  Nothing submitted yet.
                </td>
              </tr>
            ) : (
              requests.map((req) => (
                <tr key={req.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                  <td className="px-4 py-2">{req.requestType}</td>
                  <td className="px-4 py-2">{describePayload(req)}</td>
                  <td className="px-4 py-2">{req.submittedAt ? req.submittedAt.slice(0, 10) : "—"}</td>
                  <td className="px-4 py-2">
                    <span style={{ color: STATUS_COLOR[req.status] ?? "var(--color-ink)" }}>{req.status}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
