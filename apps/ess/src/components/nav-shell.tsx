"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearToken, getToken } from "@/lib/api";

const LINKS = [
  { href: "/profile", label: "My Profile" },
  { href: "/leave", label: "Leave" },
  { href: "/attendance", label: "Attendance" },
  { href: "/overtime", label: "Overtime" },
  { href: "/requests", label: "My Requests" },
];

export function NavShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const onLoginPage = pathname === "/login";

  if (onLoginPage) {
    return <>{children}</>;
  }

  function signOut() {
    clearToken();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b" style={{ borderColor: "var(--color-border)" }}>
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-8">
            <span className="font-semibold tracking-tight">HCM · ESS</span>
            <nav className="flex gap-5 text-sm">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="hover:underline"
                  style={{
                    color: pathname.startsWith(link.href)
                      ? "var(--color-accent-strong)"
                      : "var(--color-ink-dim)",
                    fontWeight: pathname.startsWith(link.href) ? 600 : 400,
                  }}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          {getToken() ? (
            <button onClick={signOut} className="text-sm" style={{ color: "var(--color-ink-dim)" }}>
              Sign out
            </button>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
