/**
 * Core HTTP client for the School Management backend.
 * - Uses NEXT_PUBLIC_API_URL (default "/api/v1", proxied by next.config.ts)
 * - Injects Bearer access token (in-memory) & x-school-id header
 * - Single-flight cookie refresh on 401 with multi-tab rotation retry
 * - Global 401 / 403 handling + structured field error parsing for React Hook Form
 */

import type { Meta } from "../types";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";

const FRIENDLY: Record<string, string> = {
  RETRY: "Someone else updated this record at the same time. Please try again.",
  CONSTRAINT_VIOLATION: "This record is referenced elsewhere and cannot be removed.",
  FORBIDDEN: "You don't have permission to perform this action in this school.",
  SCHOOL_SUSPENDED: "This school's account is currently suspended. Contact the platform administrator.",
  RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
  INTERNAL_ERROR: "Something went wrong on our side. Please try again.",
};

export class ApiError extends Error {
  fields: Record<string, string> = {};
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(FRIENDLY[code] ?? message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
    if (code !== "VALIDATION_ERROR") return;

    const general: string[] = [];
    for (const part of message.split(/, (?=(?:body|query|params)\.)/)) {
      const m = /^(?:body|query|params)\.([\w.]+): (.*)$/.exec(part);
      if (m) this.fields[m[1]!.split(".").pop()!] = m[2]!;
      else general.push(part);
    }
    // "endDate" -> "End date: …", or just the message when it already names the field.
    const labelled = Object.entries(this.fields).map(([k, v]) => {
      const label = k.replace(/([A-Z])/g, " $1").toLowerCase();
      return v.toLowerCase().includes(label) ? v : `${label[0]!.toUpperCase()}${label.slice(1)}: ${v}`;
    });
    const parts = [...general, ...labelled].map((m) => m.replace(/\.$/, ""));
    this.message = parts.length ? `${parts.join(". ")}.` : "Please check the form fields.";
  }
}

let accessToken: string | null = null;
let schoolId: string | null = null;
let onSessionLost: () => void = () => {};
let onForbidden: (err: ApiError) => void = () => {};

export const session = {
  setToken: (t: string | null) => {
    accessToken = t;
  },
  getToken: () => accessToken,
  setSchool: (id: string | null) => {
    schoolId = id;
  },
  getSchool: () => schoolId,
  onLost: (fn: () => void) => {
    onSessionLost = fn;
  },
  onForbidden: (fn: (err: ApiError) => void) => {
    onForbidden = fn;
  },
};

let refreshing: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  const attempt = async () => {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "same-origin",
    });
    if (!res.ok) return false;
    const json = await res.json();
    accessToken = json.data.accessToken;
    return true;
  };
  refreshing ??= attempt()
    .then(async (ok) => ok || (await new Promise((r) => setTimeout(r, 400)), attempt()))
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

function buildQueryString(query?: QueryParams): string {
  if (!query) return "";
  const entries = Object.entries(query).flatMap(([k, v]) =>
    v === undefined || v === null || v === "" ? [] : [[k, String(v)]]
  );
  if (!entries.length) return "";
  return "?" + new URLSearchParams(entries).toString();
}

// Token-less auth endpoints: a 401 there is a real answer, not an expired access token.
const NO_REFRESH = /^\/auth\/((refresh|login|register|logout|verify-email)$|password-reset)/;

async function send(
  method: string,
  path: string,
  body?: unknown,
  query?: QueryParams,
  retry = true
): Promise<Response> {
  const qs = buildQueryString(query);
  const headers: Record<string, string> = {};
  const isFile = body instanceof Blob;
  if (body !== undefined) {
    headers["content-type"] = isFile ? "application/octet-stream" : "application/json";
  }
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  if (schoolId && !path.startsWith("/platform") && !path.startsWith("/auth") && path !== "/schools" && path !== "/schools/my") {
    headers["x-school-id"] = schoolId;
  }

  const res = await fetch(`${API_BASE_URL}${path}${qs}`, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
  });

  if (res.status === 401 && retry && !NO_REFRESH.test(path)) {
    if (await refreshSession()) return send(method, path, body, query, false);
    onSessionLost();
  }
  return res;
}

async function fail(res: Response): Promise<never> {
  const json = await res.json().catch(() => null);
  const err = new ApiError(
    res.status,
    json?.error?.code ?? "ERROR",
    json?.error?.message ?? `Request failed (${res.status})`
  );
  if (res.status === 403) onForbidden(err);
  throw err;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  query?: QueryParams
): Promise<{ data: T; meta?: Meta }> {
  const res = await send(method, path, body, query);
  if (res.status === 204) return { data: undefined as T };
  if (!res.ok) return fail(res);
  const json = await res.json();
  return { data: json.data as T, meta: json.meta };
}

async function upload<T>(path: string, file: File, query: QueryParams = {}): Promise<T> {
  const res = await send("POST", path, file, { name: file.name, ...query });
  if (!res.ok) return fail(res);
  return (await res.json()).data as T;
}

async function openDocument(id: string): Promise<void> {
  const { url } = await request<{ url: string }>("GET", `/documents/${id}/download`).then((r) => r.data);
  const a = Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener" });
  a.click();
}

async function download(path: string, fallbackName: string, query?: QueryParams): Promise<void> {
  const res = await send("GET", path, undefined, query);
  if (!res.ok) return fail(res);
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Every page of a list the backend caps at 100 rows, for pickers that need the full set.
 *  shortcut: loads all rows into a native select, switch to search-as-you-type if lists reach thousands. */
async function listAll<T>(page: (n: number) => Promise<{ data: T[]; meta?: Meta }>): Promise<{ data: T[] }> {
  const first = await page(1);
  const rest = await Promise.all(Array.from({ length: (first.meta?.totalPages ?? 1) - 1 }, (_, i) => page(i + 2)));
  return { data: [first, ...rest].flatMap((r) => r.data) };
}

export const api = {
  get: <T>(path: string, query?: QueryParams) => request<T>("GET", path, undefined, query).then((r) => r.data),
  list: <T>(path: string, query?: QueryParams) => request<T[]>("GET", path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}).then((r) => r.data),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body).then((r) => r.data),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body).then((r) => r.data),
  del: (path: string) => request<void>("DELETE", path).then(() => undefined),
  download,
  upload,
  openDocument,
  listAll,
};
