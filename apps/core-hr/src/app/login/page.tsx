"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, setToken, type LoginResponse } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.post<LoginResponse>("/auth/login", { email, password });
      setToken(res.accessToken);
      router.replace("/entities");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the API");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-lg border p-8"
        style={{ borderColor: "var(--color-border)", background: "var(--color-bg-panel)" }}
      >
        <h1 className="mb-1 text-lg font-semibold">HCM · Core HR</h1>
        <p className="mb-6 text-sm" style={{ color: "var(--color-ink-dim)" }}>
          Sign in with your admin account.
        </p>

        <label className="mb-1 block text-sm">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 w-full rounded border px-3 py-2 text-sm"
          style={{ borderColor: "var(--color-border)" }}
        />

        <label className="mb-1 block text-sm">Password</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded border px-3 py-2 text-sm"
          style={{ borderColor: "var(--color-border)" }}
        />

        {error ? (
          <p className="mb-4 text-sm" style={{ color: "var(--color-red)" }}>
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          style={{ background: "var(--color-accent)" }}
        >
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
