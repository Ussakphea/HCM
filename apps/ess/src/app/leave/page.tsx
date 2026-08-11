"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type LeaveBalance, type MyEmployee } from "@/lib/api";

export default function LeavePage() {
  const { ready } = useAuthGuard();
  const [profile, setProfile] = useState<MyEmployee | null>(null);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    try {
      const me = await api.get<MyEmployee>("/employees/me");
      setProfile(me);
      setBalances(await api.get<LeaveBalance[]>(`/leave/balances/mine?year=${new Date().getFullYear()}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load leave data");
    }
  }

  useEffect(() => {
    if (ready) void load();
  }, [ready]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post("/leave/requests", {
        entityId: profile?.entityId,
        leaveTypeId,
        startDate,
        endDate,
        reason: reason || undefined,
      });
      setNotice("Leave request submitted — it's now awaiting approval.");
      setStartDate("");
      setEndDate("");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit the request");
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) return null;

  const inputStyle = { borderColor: "var(--color-border)" };
  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold">Leave</h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Your balances and a form to request time off.
        </p>
      </div>

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}
      {notice ? <p style={{ color: "var(--color-accent-strong)" }}>{notice}</p> : null}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {balances.length === 0 ? (
          <p style={{ color: "var(--color-ink-dim)" }}>No balances set for you yet — ask HR.</p>
        ) : (
          balances.map((b) => (
            <div key={b.id} className="rounded-lg border p-4 text-sm" style={panelStyle}>
              <p className="font-medium">{b.leaveType.name}</p>
              <p style={{ color: "var(--color-ink-dim)" }}>
                {(Number(b.openingDays) - Number(b.usedDays)).toFixed(1)} / {b.openingDays} days left
              </p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-lg border p-4" style={panelStyle}>
        <h2 className="text-sm font-medium">Request leave</h2>
        <div className="flex flex-wrap items-end gap-3">
          <select
            required
            value={leaveTypeId}
            onChange={(e) => setLeaveTypeId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          >
            <option value="">Leave type…</option>
            {balances.map((b) => (
              <option key={b.leaveTypeId} value={b.leaveTypeId}>
                {b.leaveType.name}
              </option>
            ))}
          </select>
          <input
            required
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <span style={{ color: "var(--color-ink-dim)" }}>to</span>
          <input
            required
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <input
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 min-w-40 rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            style={{ background: "var(--color-accent)" }}
          >
            {submitting ? "Submitting…" : "Submit request"}
          </button>
        </div>
      </form>
    </div>
  );
}
