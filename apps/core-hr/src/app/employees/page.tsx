"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type Employee, type LegalEntity, type OrgUnit } from "@/lib/api";

export default function EmployeesPage() {
  const { ready } = useAuthGuard();
  const [entities, setEntities] = useState<LegalEntity[]>([]);
  const [entityId, setEntityId] = useState<string>("");
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [ouName, setOuName] = useState("");
  const [ouCode, setOuCode] = useState("");
  const [ouSubmitting, setOuSubmitting] = useState(false);

  const [empNumber, setEmpNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [orgUnitId, setOrgUnitId] = useState("");
  const [empSubmitting, setEmpSubmitting] = useState(false);

  useEffect(() => {
    if (!ready) return;
    api
      .get<LegalEntity[]>("/org/legal-entities")
      .then((list) => {
        setEntities(list);
        if (list.length > 0) setEntityId(list[0].id);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load entities"));
  }, [ready]);

  async function loadScoped(id: string) {
    try {
      const [ous, emps] = await Promise.all([
        api.get<OrgUnit[]>(`/org/org-units?entityId=${id}`),
        api.get<Employee[]>(`/employees?entityId=${id}`),
      ]);
      setOrgUnits(ous);
      setEmployees(emps);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load org units/employees");
    }
  }

  useEffect(() => {
    if (entityId) void loadScoped(entityId);
  }, [entityId]);

  async function onCreateOrgUnit(e: React.FormEvent) {
    e.preventDefault();
    setOuSubmitting(true);
    setError(null);
    try {
      await api.post("/org/org-units", { entityId, name: ouName, code: ouCode });
      setOuName("");
      setOuCode("");
      await loadScoped(entityId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the department");
    } finally {
      setOuSubmitting(false);
    }
  }

  async function onCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    setEmpSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.post<{ tempPassword: string }>("/employees", {
        entityId,
        employeeNumber: empNumber,
        firstName,
        lastName,
        loginEmail,
        hireDate,
        orgUnitId: orgUnitId || undefined,
      });
      setNotice(`Employee created. Temporary password: ${result.tempPassword} (share this once — it isn't stored anywhere).`);
      setEmpNumber("");
      setFirstName("");
      setLastName("");
      setLoginEmail("");
      setHireDate("");
      setOrgUnitId("");
      await loadScoped(entityId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the employee");
    } finally {
      setEmpSubmitting(false);
    }
  }

  if (!ready) return null;

  const inputStyle = { borderColor: "var(--color-border)" };
  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Employees</h1>
          <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
            Scoped to one legal entity at a time.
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

      {error ? <p style={{ color: "var(--color-red)" }}>{error}</p> : null}
      {notice ? <p style={{ color: "var(--color-accent-strong)" }}>{notice}</p> : null}

      {entityId ? (
        <>
          <section className="rounded-lg border p-4" style={panelStyle}>
            <h2 className="mb-3 text-sm font-medium">Departments (org units)</h2>
            <form onSubmit={onCreateOrgUnit} className="mb-4 flex flex-wrap items-end gap-3">
              <input
                required
                placeholder="Name (e.g. Head Office)"
                value={ouName}
                onChange={(e) => setOuName(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <input
                required
                placeholder="Code (e.g. HQ)"
                value={ouCode}
                onChange={(e) => setOuCode(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <button
                type="submit"
                disabled={ouSubmitting}
                className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                style={{ background: "var(--color-accent)" }}
              >
                {ouSubmitting ? "Adding…" : "Add department"}
              </button>
            </form>
            <div className="flex flex-wrap gap-2 text-sm">
              {orgUnits.length === 0 ? (
                <span style={{ color: "var(--color-ink-dim)" }}>No departments yet.</span>
              ) : (
                orgUnits.map((ou) => (
                  <span
                    key={ou.id}
                    className="rounded-full border px-3 py-1"
                    style={{ borderColor: "var(--color-border)" }}
                  >
                    {ou.name}
                  </span>
                ))
              )}
            </div>
          </section>

          <section className="rounded-lg border p-4" style={panelStyle}>
            <h2 className="mb-3 text-sm font-medium">Add an employee</h2>
            <form onSubmit={onCreateEmployee} className="flex flex-wrap items-end gap-3">
              <input
                required
                placeholder="Employee #"
                value={empNumber}
                onChange={(e) => setEmpNumber(e.target.value)}
                className="w-28 rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <input
                required
                placeholder="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <input
                required
                placeholder="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <input
                required
                type="email"
                placeholder="Login email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <input
                required
                type="date"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              />
              <select
                value={orgUnitId}
                onChange={(e) => setOrgUnitId(e.target.value)}
                className="rounded border px-3 py-2 text-sm"
                style={inputStyle}
              >
                <option value="">No department</option>
                {orgUnits.map((ou) => (
                  <option key={ou.id} value={ou.id}>
                    {ou.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={empSubmitting}
                className="rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                style={{ background: "var(--color-accent)" }}
              >
                {empSubmitting ? "Creating…" : "Create employee"}
              </button>
            </form>
          </section>

          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "var(--color-border)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left" style={{ background: "var(--color-bg)" }}>
                  <th className="px-4 py-2 font-medium">#</th>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Department</th>
                  <th className="px-4 py-2 font-medium">Hired</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 ? (
                  <tr>
                    <td className="px-4 py-3" colSpan={5} style={{ color: "var(--color-ink-dim)" }}>
                      No employees yet — add one above.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => (
                    <tr key={emp.id} className="border-t" style={{ borderColor: "var(--color-border)" }}>
                      <td className="px-4 py-2 font-mono text-xs">{emp.employeeNumber}</td>
                      <td className="px-4 py-2">
                        {emp.firstName} {emp.lastName}
                      </td>
                      <td className="px-4 py-2">{emp.orgUnit?.name ?? "—"}</td>
                      <td className="px-4 py-2">{emp.hireDate.slice(0, 10)}</td>
                      <td className="px-4 py-2">{emp.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
