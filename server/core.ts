import type { D1Database } from "@cloudflare/workers-types";

export type Env = {
  DB?: D1Database;
  APP_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  SUPPORT_EMAIL?: string;
  PAYFAST_MERCHANT_ID?: string;
  PAYFAST_MERCHANT_KEY?: string;
  PAYFAST_PASSPHRASE?: string;
  PAYFAST_MODE?: string;
  /** Sandbox-only test switch: skip PayFast source-IP and server validation. */
  PAYFAST_SKIP_REMOTE_CHECKS?: string;
  ADMIN_SETUP_TOKEN?: string;
  /** Local/preview only: SameSite=None cookies so sign-in works inside an iframe. */
  PREVIEW_COOKIES?: string;
  /** Local only: return verification/reset links in API responses. */
  DEV_EXPOSE_LINKS?: string;
};

export type DB = D1Database;

export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;

export const randomToken = (bytes = 32) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));

export const toHex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256(value: string) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/** Constant-time comparison for equal-length secrets. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function first<T>(db: DB, sql: string, ...binds: unknown[]) {
  return (await db.prepare(sql).bind(...binds).first()) as T | null;
}

export async function all<T>(db: DB, sql: string, ...binds: unknown[]) {
  return ((await db.prepare(sql).bind(...binds).all()).results ?? []) as T[];
}

export async function run(db: DB, sql: string, ...binds: unknown[]) {
  return db.prepare(sql).bind(...binds).run();
}

export const stmt = (db: DB, sql: string, ...binds: unknown[]) => db.prepare(sql).bind(...binds);

export function text(value: unknown, label: string, { max = 300, min = 1, optional = false } = {}) {
  const s = typeof value === "string" ? value.trim() : value === undefined || value === null ? "" : String(value).trim();
  if (!s) {
    if (optional) return "";
    throw new HttpError(400, `${label} is required.`);
  }
  if (s.length < min) throw new HttpError(400, `${label} is too short.`);
  if (s.length > max) throw new HttpError(400, `${label} is too long (max ${max} characters).`);
  return s;
}

export function email(value: unknown) {
  const s = text(value, "Email", { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400, "Enter a valid email address.");
  return s;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) return value as T;
  throw new HttpError(400, `Choose a valid ${label}.`);
}

export function int(value: unknown, label: string, { min = 0, max = 1e12 } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} is invalid.`);
  return n;
}
