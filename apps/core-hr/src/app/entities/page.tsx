"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type LegalEntity } from "@/lib/api";

export default function EntitiesPage() {
  const { ready } = useAuthGuard();
  const [entities, setEntities] = useState<LegalEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setEntities(await api.get<LegalEntity[]>("/org/legal-entities"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load entities");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (ready) void load();
  }, [ready]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/org/legal-entities", { code, name });
      setCode("");
      setName("");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not create the entity",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) return null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-lg font-semibold">Legal entities</h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Subsidiaries under the parent organization — the payroll and statutory boundary.
        </p>
      </div>

      <form
        onSubmit={onCreate}
        className="flex flex-wrap items-end gap-3 rounded-lg border p-4"
        style={{ borderColor: "var(--color-border)", background: "var(--color-bg-panel)" }}
      >
        <div>
          <label className="mb-1 block text-xs" style={{ color: "var(--color-ink-dim)" }}>
            Code
          </label>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. KH-01"
            className="rounded border px-3 py-2 text-sm"
            style={{ borderColor: "var(--color-border)" }}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs" style={{ color: "var(--color-ink-dim)" }}>
            Name
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Acme Cambodia Ltd"
            className="rounded border px-3 py-2 text-sm"
            style={{ borderColor: "var(--color-border)" }}
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          style={{ background: "var(--color-accent)" }}
        >
          {submitting ? "Creating…" : "Create entity"}
        </button>
      </form>

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}

      <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ background: "var(--color-bg)" }}>
              <th className="px-4 py-2 font-medium">Code</th>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Country</th>
              <th className="px-4 py-2 font-medium">Currency</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-3" colSpan={4} style={{ color: "var(--color-ink-dim)" }}>
                  Loading…
                </td>
              </tr>
            ) : entities.length === 0 ? (
              <tr>
                <td className="px-4 py-3" colSpan={4} style={{ color: "var(--color-ink-dim)" }}>
                  No entities yet — create one above.
                </td>
              </tr>
            ) : (
              entities.map((entity) => (
                <tr key={entity.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                  <td className="px-4 py-2 font-mono text-xs">{entity.code}</td>
                  <td className="px-4 py-2">{entity.name}</td>
                  <td className="px-4 py-2">{entity.country}</td>
                  <td className="px-4 py-2">{entity.currency}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
