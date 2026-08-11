"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { useEntitySelector } from "@/lib/use-entity-selector";
import { api, ApiError, type WorkflowRequest } from "@/lib/api";

function describePayload(req: WorkflowRequest): string {
  const p = req.payload;
  if (req.requestType === "LEAVE") {
    return `${p.days ?? "?"} day(s), ${String(p.startDate ?? "").slice(0, 10)} → ${String(p.endDate ?? "").slice(0, 10)}${p.reason ? ` — ${p.reason}` : ""}`;
  }
  if (req.requestType === "OVERTIME") {
    return `${p.hours ?? "?"}h on ${String(p.date ?? "").slice(0, 10)}${p.reason ? ` — ${p.reason}` : ""}`;
  }
  return JSON.stringify(p);
}

export default function ApprovalsPage() {
  const { ready } = useAuthGuard();
  const { entities, entityId, setEntityId, error: entityError } = useEntitySelector(ready);
  const [pending, setPending] = useState<WorkflowRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [decidingId, setDecidingId] = useState<string | null>(null);

  async function load(id: string) {
    try {
      setPending(await api.get<WorkflowRequest[]>(`/workflow/requests/pending?entityId=${id}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load pending approvals");
    }
  }

  useEffect(() => {
    if (entityId) void load(entityId);
  }, [entityId]);

  async function decide(id: string, action: "APPROVE" | "REJECT") {
    setDecidingId(id);
    setError(null);
    try {
      await api.post(`/workflow/requests/${id}/decide`, { action });
      await load(entityId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not record the decision");
    } finally {
      setDecidingId(null);
    }
  }

  if (!ready) return null;

  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Approvals</h1>
          <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
            Requests awaiting a decision from you, in this entity.
          </p>
        </div>
        <select
          value={entityId}
          onChange={(e) => setEntityId(e.target.value)}
          className="rounded border px-3 py-2 text-sm"
          style={{ borderColor: "var(--color-border)" }}
        >
          {entities.map((entity) => (
            <option key={entity.id} value={entity.id}>
              {entity.name} ({entity.code})
            </option>
          ))}
        </select>
      </div>

      {(error ?? entityError) ? <p style={{ color: "var(--color-red)" }}>{error ?? entityError}</p> : null}

      <div className="flex flex-col gap-3">
        {pending.length === 0 ? (
          <p style={{ color: "var(--color-ink-dim)" }}>Nothing waiting on you right now.</p>
        ) : (
          pending.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between rounded-lg border p-4"
              style={panelStyle}
            >
              <div>
                <p className="text-sm font-medium">
                  {req.requestType} — {req.requestedBy?.firstName} {req.requestedBy?.lastName}{" "}
                  <span style={{ color: "var(--color-ink-dim)" }}>#{req.requestedBy?.employeeNumber}</span>
                </p>
                <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
                  {describePayload(req)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={decidingId === req.id}
                  onClick={() => decide(req.id, "APPROVE")}
                  className="rounded px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                  style={{ background: "var(--color-accent)" }}
                >
                  Approve
                </button>
                <button
                  disabled={decidingId === req.id}
                  onClick={() => decide(req.id, "REJECT")}
                  className="rounded border px-3 py-1.5 text-sm font-medium disabled:opacity-60"
                  style={{ borderColor: "var(--color-red)", color: "var(--color-red)" }}
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
