"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type AttendanceRecord } from "@/lib/api";

export default function AttendancePage() {
  const { ready } = useAuthGuard();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setRecords(await api.get<AttendanceRecord[]>("/attendance/mine"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load attendance");
    }
  }

  useEffect(() => {
    if (ready) void load();
  }, [ready]);

  async function clockIn() {
    setBusy(true);
    setError(null);
    try {
      await api.post("/attendance/clock-in");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not clock in");
    } finally {
      setBusy(false);
    }
  }

  async function clockOut() {
    setBusy(true);
    setError(null);
    try {
      await api.post("/attendance/clock-out");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not clock out");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;

  const today = records.find((r) => r.date.slice(0, 10) === new Date().toISOString().slice(0, 10));
  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold">Attendance</h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Clock in when you start, clock out when you&apos;re done.
        </p>
      </div>

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}

      <div className="flex items-center gap-3 rounded-lg border p-4" style={panelStyle}>
        <button
          onClick={clockIn}
          disabled={busy || !!today?.clockIn}
          className="rounded px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          style={{ background: "var(--color-accent)" }}
        >
          Clock in
        </button>
        <button
          onClick={clockOut}
          disabled={busy || !today?.clockIn || !!today?.clockOut}
          className="rounded border px-4 py-2 text-sm font-medium disabled:opacity-40"
          style={{ borderColor: "var(--color-border)" }}
        >
          Clock out
        </button>
        {today ? (
          <span className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
            Today: {today.clockIn ? today.clockIn.slice(11, 16) : "—"} → {today.clockOut ? today.clockOut.slice(11, 16) : "—"}
          </span>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--color-bg)" }}>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Clock in</th>
              <th className="px-4 py-2 font-medium">Clock out</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="px-4 py-3" colSpan={4} style={{ color: "var(--color-ink-dim)" }}>
                  No records yet.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                  <td className="px-4 py-2">{r.date.slice(0, 10)}</td>
                  <td className="px-4 py-2">{r.clockIn ? r.clockIn.slice(11, 16) : "—"}</td>
                  <td className="px-4 py-2">{r.clockOut ? r.clockOut.slice(11, 16) : "—"}</td>
                  <td className="px-4 py-2">{r.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
