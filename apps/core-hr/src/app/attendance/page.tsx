"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { useEntitySelector } from "@/lib/use-entity-selector";
import { api, ApiError, type AttendanceRecord } from "@/lib/api";

const STATUS_COLOR: Record<string, string> = {
  ON_TIME: "var(--color-accent-strong)",
  LATE: "var(--color-amber, #b4762a)",
  ABSENT: "var(--color-red)",
  HALF_DAY: "var(--color-ink-dim)",
};

export default function AttendancePage() {
  const { ready } = useAuthGuard();
  const { entities, entityId, setEntityId, error: entityError } = useEntitySelector(ready);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!entityId) return;
    api
      .get<AttendanceRecord[]>(`/attendance?entityId=${entityId}`)
      .then(setRecords)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load attendance"));
  }, [entityId]);

  if (!ready) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Attendance</h1>
          <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
            Most recent 100 records across the entity.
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

      <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--color-bg)" }}>
              <th className="px-4 py-2 font-medium">Employee</th>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Clock in</th>
              <th className="px-4 py-2 font-medium">Clock out</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="px-4 py-3" colSpan={5} style={{ color: "var(--color-ink-dim)" }}>
                  No attendance records yet.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                  <td className="px-4 py-2">
                    {r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : "—"}
                  </td>
                  <td className="px-4 py-2">{r.date.slice(0, 10)}</td>
                  <td className="px-4 py-2">{r.clockIn ? r.clockIn.slice(11, 16) : "—"}</td>
                  <td className="px-4 py-2">{r.clockOut ? r.clockOut.slice(11, 16) : "—"}</td>
                  <td className="px-4 py-2">
                    <span style={{ color: STATUS_COLOR[r.status] ?? "var(--color-ink)" }}>{r.status}</span>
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
