"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { useEntitySelector } from "@/lib/use-entity-selector";
import { api, ApiError, type Employee, type LeavePolicy, type LeaveType } from "@/lib/api";

export default function LeavePage() {
  const { ready } = useAuthGuard();
  const { entities, entityId, setEntityId, error: entityError } = useEntitySelector(ready);
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [typeCode, setTypeCode] = useState("");
  const [typeName, setTypeName] = useState("");
  const [typeSubmitting, setTypeSubmitting] = useState(false);

  const [policyTypeId, setPolicyTypeId] = useState("");
  const [policyDays, setPolicyDays] = useState("");
  const [policySubmitting, setPolicySubmitting] = useState(false);

  const [balanceEmployeeId, setBalanceEmployeeId] = useState("");
  const [balanceTypeId, setBalanceTypeId] = useState("");
  const [balanceYear, setBalanceYear] = useState(String(new Date().getFullYear()));
  const [balanceDays, setBalanceDays] = useState("");
  const [balanceSubmitting, setBalanceSubmitting] = useState(false);

  async function loadScoped(id: string) {
    try {
      const [t, p, e] = await Promise.all([
        api.get<LeaveType[]>(`/leave/types?entityId=${id}`),
        api.get<LeavePolicy[]>(`/leave/policies?entityId=${id}`),
        api.get<Employee[]>(`/employees?entityId=${id}`),
      ]);
      setTypes(t);
      setPolicies(p);
      setEmployees(e);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load leave data");
    }
  }

  useEffect(() => {
    if (entityId) void loadScoped(entityId);
  }, [entityId]);

  async function onCreateType(e: React.FormEvent) {
    e.preventDefault();
    setTypeSubmitting(true);
    setError(null);
    try {
      await api.post("/leave/types", { entityId, code: typeCode, name: typeName });
      setTypeCode("");
      setTypeName("");
      await loadScoped(entityId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the leave type");
    } finally {
      setTypeSubmitting(false);
    }
  }

  async function onCreatePolicy(e: React.FormEvent) {
    e.preventDefault();
    setPolicySubmitting(true);
    setError(null);
    try {
      await api.post("/leave/policies", {
        entityId,
        leaveTypeId: policyTypeId,
        annualEntitlementDays: Number(policyDays),
      });
      setPolicyDays("");
      await loadScoped(entityId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not set the policy");
    } finally {
      setPolicySubmitting(false);
    }
  }

  async function onSetBalance(e: React.FormEvent) {
    e.preventDefault();
    setBalanceSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post("/leave/balances", {
        entityId,
        employeeId: balanceEmployeeId,
        leaveTypeId: balanceTypeId,
        year: Number(balanceYear),
        openingDays: Number(balanceDays),
      });
      setNotice("Balance set.");
      setBalanceDays("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not set the balance");
    } finally {
      setBalanceSubmitting(false);
    }
  }

  if (!ready) return null;

  const inputStyle = { borderColor: "var(--color-border)" };
  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Leave</h1>
          <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
            Leave types, entitlement policies, and employee balances.
          </p>
        </div>
        <select
          value={entityId}
          onChange={(e) => setEntityId(e.target.value)}
          className="rounded border px-3 py-2 text-sm"
          style={inputStyle}
        >
          {entities.map((entity) => (
            <option key={entity.id} value={entity.id}>
              {entity.name} ({entity.code})
            </option>
          ))}
        </select>
      </div>

      {(error ?? entityError) ? <p style={{ color: "var(--color-red)" }}>{error ?? entityError}</p> : null}
      {notice ? <p style={{ color: "var(--color-accent-strong)" }}>{notice}</p> : null}

      <section className="rounded-lg border p-4" style={panelStyle}>
        <h2 className="mb-3 text-sm font-medium">Leave types</h2>
        <form onSubmit={onCreateType} className="mb-4 flex flex-wrap items-end gap-3">
          <input
            required
            placeholder="Code (e.g. ANNUAL)"
            value={typeCode}
            onChange={(e) => setTypeCode(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <input
            required
            placeholder="Name (e.g. Annual Leave)"
            value={typeName}
            onChange={(e) => setTypeName(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={typeSubmitting}
            className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            style={{ background: "var(--color-accent)" }}
          >
            {typeSubmitting ? "Adding…" : "Add leave type"}
          </button>
        </form>
        <div className="flex flex-wrap gap-2 text-sm">
          {types.length === 0 ? (
            <span style={{ color: "var(--color-ink-dim)" }}>No leave types yet.</span>
          ) : (
            types.map((t) => (
              <span key={t.id} className="rounded-full border px-3 py-1" style={{ borderColor: "var(--color-border)" }}>
                {t.name} ({t.code})
              </span>
            ))
          )}
        </div>
      </section>

      <section className="rounded-lg border p-4" style={panelStyle}>
        <h2 className="mb-3 text-sm font-medium">Entitlement policies</h2>
        <form onSubmit={onCreatePolicy} className="mb-4 flex flex-wrap items-end gap-3">
          <select
            required
            value={policyTypeId}
            onChange={(e) => setPolicyTypeId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          >
            <option value="">Leave type…</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            step="0.5"
            min="0"
            placeholder="Days/year"
            value={policyDays}
            onChange={(e) => setPolicyDays(e.target.value)}
            className="w-28 rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={policySubmitting}
            className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            style={{ background: "var(--color-accent)" }}
          >
            {policySubmitting ? "Saving…" : "Set policy"}
          </button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left" style={{ background: "var(--color-bg)" }}>
                <th className="px-4 py-2 font-medium">Leave type</th>
                <th className="px-4 py-2 font-medium">Annual entitlement</th>
              </tr>
            </thead>
            <tbody>
              {policies.length === 0 ? (
                <tr>
                  <td className="px-4 py-3" colSpan={2} style={{ color: "var(--color-ink-dim)" }}>
                    No policies set yet.
                  </td>
                </tr>
              ) : (
                policies.map((p) => (
                  <tr key={p.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                    <td className="px-4 py-2">{p.leaveType.name}</td>
                    <td className="px-4 py-2">{p.annualEntitlementDays} days</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border p-4" style={panelStyle}>
        <h2 className="mb-3 text-sm font-medium">Set an employee&apos;s opening balance</h2>
        <form onSubmit={onSetBalance} className="flex flex-wrap items-end gap-3">
          <select
            required
            value={balanceEmployeeId}
            onChange={(e) => setBalanceEmployeeId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          >
            <option value="">Employee…</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.firstName} {emp.lastName} (#{emp.employeeNumber})
              </option>
            ))}
          </select>
          <select
            required
            value={balanceTypeId}
            onChange={(e) => setBalanceTypeId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
            style={inputStyle}
          >
            <option value="">Leave type…</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            min="2000"
            max="2100"
            value={balanceYear}
            onChange={(e) => setBalanceYear(e.target.value)}
            className="w-24 rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <input
            required
            type="number"
            step="0.5"
            min="0"
            placeholder="Opening days"
            value={balanceDays}
            onChange={(e) => setBalanceDays(e.target.value)}
            className="w-28 rounded border px-3 py-2 text-sm"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={balanceSubmitting}
            className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            style={{ background: "var(--color-accent)" }}
          >
            {balanceSubmitting ? "Saving…" : "Set balance"}
          </button>
        </form>
      </section>
    </div>
  );
}
