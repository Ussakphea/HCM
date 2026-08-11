/**
 * Every screen in this app goes through here — nothing talks to the database
 * directly, this is just a thin typed wrapper over the same REST API that
 * ESS and the mobile app also call.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";
const TOKEN_STORAGE_KEY = "hcm.accessToken";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearToken() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(res.status, body.message ?? `Request failed with ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
};

// --- Domain types (mirrors apps/api's DTOs/Prisma models) ---

export interface LegalEntity {
  id: string;
  code: string;
  name: string;
  country: string;
  currency: string;
}

export interface OrgUnit {
  id: string;
  entityId: string;
  name: string;
  code: string;
  parentId: string | null;
}

export interface Employee {
  id: string;
  entityId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  hireDate: string;
  status: string;
  orgUnit: OrgUnit | null;
}

export interface LoginResponse {
  accessToken: string;
  user: { id: string; email: string; employeeId: string | null };
}
