"use client";

import { useEffect, useState } from "react";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { api, ApiError, type MyEmployee } from "@/lib/api";

export default function ProfilePage() {
  const { ready } = useAuthGuard();
  const [profile, setProfile] = useState<MyEmployee | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ready) return;
    api
      .get<MyEmployee>("/employees/me")
      .then(setProfile)
      .catch((err) =>
        setError(
          err instanceof ApiError && err.status === 404
            ? "This account isn't linked to an employee profile."
            : "Could not load your profile",
        ),
      )
      .finally(() => setLoading(false));
  }, [ready]);

  if (!ready || loading) return null;

  if (error) {
    return <p style={{ color: "var(--color-red)" }}>{error}</p>;
  }
  if (!profile) return null;

  const panelStyle = { borderColor: "var(--color-border)", background: "var(--color-bg-panel)" };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-semibold">
          {profile.firstName} {profile.lastName}
        </h1>
        <p className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Employee #{profile.employeeNumber} · {profile.status}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border p-6 text-sm" style={panelStyle}>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Department</dt>
          <dd>{profile.orgUnit?.name ?? "—"}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Position</dt>
          <dd>{profile.position?.title ?? "—"}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Manager</dt>
          <dd>
            {profile.manager ? `${profile.manager.firstName} ${profile.manager.lastName}` : "—"}
          </dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Hire date</dt>
          <dd>{profile.hireDate.slice(0, 10)}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Personal email</dt>
          <dd>{profile.personalEmail ?? "—"}</dd>
        </div>
        <div>
          <dt style={{ color: "var(--color-ink-dim)" }}>Phone</dt>
          <dd>{profile.phone ?? "—"}</dd>
        </div>
      </dl>
    </div>
  );
}
