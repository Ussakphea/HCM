/**
 * Same API, same domain logic as Core HR — ESS is a permission-scoped view
 * ("self" only), not a separate implementation. See apps/core-hr/src/lib/api.ts.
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

export interface LoginResponse {
  accessToken: string;
  user: { id: string; email: string; employeeId: string | null };
}

export interface MyEmployee {
  id: string;
  entityId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  personalEmail: string | null;
  phone: string | null;
  hireDate: string;
  status: string;
  orgUnit: { name: string } | null;
  position: { title: string } | null;
  manager: { firstName: string; lastName: string } | null;
}

export interface WorkflowRequestSummary {
  id: string;
  requestType: string;
  status: string;
  payload: Record<string, unknown>;
  submittedAt: string | null;
  decidedAt: string | null;
}

export interface LeaveType {
  id: string;
  code: string;
  name: string;
}

export interface LeaveBalance {
  id: string;
  leaveTypeId: string;
  year: number;
  openingDays: string;
  usedDays: string;
  leaveType: LeaveType;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  status: string;
}

export interface OvertimeClaim {
  id: string;
  date: string;
  hours: string;
}
