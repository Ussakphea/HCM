"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type MyEmployee, type OvertimeClaim } from "@/lib/api";

export default function OvertimePage() {
  const { ready } = useAuthGuard();
  const [profile, setProfile] = useState<MyEmployee | null>(null);
  const [claims, setClaims] = useState<OvertimeClaim[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [date, setDate] = useState("");
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    try {
      setProfile(await api.get<MyEmployee>("/employees/me"));
      setClaims(await api.get<OvertimeClaim[]>("/overtime/claims/mine"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load overtime data");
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
      await api.post("/overtime/requests", {
        entityId: profile?.entityId,
        date,
        hours: Number(hours),
        reason: reason || undefined,
      });
      setNotice("Overtime request submitted — it's now awaiting approval.");
      setDate("");
      setHours("");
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
        <h1 className="text-lg font-semibold">Overtime</h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Claim overtime hours for approval.
        </p>
      </div>

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}
      {notice ? <p style={{ color: "var(--color-accent-strong)" }}>{notice}</p> : null}

      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3 rounded-lg border p-4" style={panelStyle}>
        <input
          required
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded border px-3 py-2 text-sm"
          style={inputStyle}
        />
        <input
          required
          type="number"
          step="0.5"
          min="0.5"
          max="12"
          placeholder="Hours"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          className="w-24 rounded border px-3 py-2 text-sm"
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
      </form>

      <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--color-bg)" }}>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Hours claimed</th>
            </tr>
          </thead>
          <tbody>
            {claims.length === 0 ? (
              <tr>
                <td className="px-4 py-3" colSpan={2} style={{ color: "var(--color-ink-dim)" }}>
                  No approved claims yet.
                </td>
              </tr>
            ) : (
              claims.map((c) => (
                <tr key={c.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                  <td className="px-4 py-2">{c.date.slice(0, 10)}</td>
                  <td className="px-4 py-2">{c.hours}h</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
