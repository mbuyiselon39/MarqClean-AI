/**
 * PayFast integration (developers.payfast.co.za): form-post checkout with card
 * subscriptions, ITN verification and the subscriptions API.
 */
import { HttpError, type Env } from "./core";
import { md5 } from "./md5";

export type Mode = "live" | "sandbox";

export const payfastConfigured = (env: Env) => Boolean(env.PAYFAST_MERCHANT_ID && env.PAYFAST_MERCHANT_KEY && env.PAYFAST_PASSPHRASE);
export const payfastMode = (env: Env): Mode => (env.PAYFAST_MODE === "live" ? "live" : "sandbox");
const host = (env: Env) => (payfastMode(env) === "live" ? "https://www.payfast.co.za" : "https://sandbox.payfast.co.za");
export const processUrl = (env: Env) => `${host(env)}/eng/process`;

/** PHP urlencode(): uppercase hex, spaces as "+", and !'()*~ escaped. */
export const phpEncode = (value: string) =>
  encodeURIComponent(value)
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+");

/** Field order PayFast requires for the checkout signature (not alphabetical). */
export const CHECKOUT_ORDER = [
  "merchant_id", "merchant_key", "return_url", "cancel_url", "notify_url", "name_first", "name_last", "email_address", "cell_number",
  "m_payment_id", "amount", "item_name", "item_description", "custom_int1", "custom_int2", "custom_int3", "custom_int4", "custom_int5",
  "custom_str1", "custom_str2", "custom_str3", "custom_str4", "custom_str5", "email_confirmation", "confirmation_address", "payment_method",
  "subscription_type", "billing_date", "recurring_amount", "frequency", "cycles",
];

export function checkoutFields(env: Env, values: Record<string, string>) {
  const all: Record<string, string> = { merchant_id: env.PAYFAST_MERCHANT_ID!, merchant_key: env.PAYFAST_MERCHANT_KEY!, ...values };
  const fields = CHECKOUT_ORDER.filter((k) => (all[k] ?? "").trim() !== "").map((k) => [k, all[k].trim()] as [string, string]);
  const base = fields.map(([k, v]) => `${k}=${phpEncode(v)}`).join("&");
  const signature = md5(`${base}&passphrase=${phpEncode(env.PAYFAST_PASSPHRASE!.trim())}`);
  return Object.fromEntries([...fields, ["signature", signature]]);
}

/** ITN signature covers the posted fields in received order, up to `signature`. */
export function itnParamString(params: [string, string][]) {
  const parts: string[] = [];
  for (const [key, value] of params) {
    if (key === "signature") break;
    parts.push(`${key}=${phpEncode(value)}`);
  }
  return parts.join("&");
}

export function itnSignatureValid(params: [string, string][], passphrase: string) {
  const given = params.find(([k]) => k === "signature")?.[1] ?? "";
  const base = itnParamString(params);
  const expected = md5(passphrase ? `${base}&passphrase=${phpEncode(passphrase.trim())}` : base);
  return given.toLowerCase() === expected;
}

const PAYFAST_RANGES = ["197.97.145.144/28", "41.74.179.192/27", "102.216.36.0/28", "102.216.36.128/28", "144.126.193.139/32"];

const ipToInt = (ip: string) => ip.split(".").reduce((acc, part) => ((acc << 8) | Number(part)) >>> 0, 0);

export function isPayfastIp(ip: string) {
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
  const value = ipToInt(ip);
  return PAYFAST_RANGES.some((range) => {
    const [base, bits] = range.split("/");
    const mask = Number(bits) === 0 ? 0 : (0xffffffff << (32 - Number(bits))) >>> 0;
    return (value & mask) >>> 0 === (ipToInt(base) & mask) >>> 0;
  });
}

/** All four checks PayFast recommends. Throws if any of them fails. */
export async function verifyItn(env: Env, params: [string, string][], remoteIp: string, fetcher: typeof fetch = fetch) {
  const data = new Map(params);
  if (data.get("merchant_id") !== env.PAYFAST_MERCHANT_ID) throw new HttpError(400, "ITN merchant mismatch.");
  if (!itnSignatureValid(params, env.PAYFAST_PASSPHRASE ?? "")) throw new HttpError(400, "ITN signature mismatch.");
  const skipRemote = payfastMode(env) === "sandbox" && env.PAYFAST_SKIP_REMOTE_CHECKS === "1";
  if (skipRemote) return;
  if (payfastMode(env) === "live" && !isPayfastIp(remoteIp)) throw new HttpError(400, "ITN source not recognised.");
  const response = await fetcher(`${host(env)}/eng/query/validate`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: itnParamString(params),
  });
  const answer = (await response.text()).trim();
  if (!answer.startsWith("VALID")) throw new HttpError(400, "PayFast did not confirm this notification.");
}

export function apiSignature(params: Record<string, string>, passphrase: string) {
  const all: Record<string, string> = { ...params, passphrase };
  return md5(Object.keys(all).sort().filter((k) => all[k] !== "").map((k) => `${k}=${phpEncode(all[k])}`).join("&"));
}

export async function cancelPayfastSubscription(env: Env, token: string, fetcher: typeof fetch = fetch) {
  const headers: Record<string, string> = {
    "merchant-id": env.PAYFAST_MERCHANT_ID!,
    version: "v1",
    timestamp: new Date().toISOString().slice(0, 19) + "+00:00",
  };
  headers.signature = apiSignature(headers, env.PAYFAST_PASSPHRASE!);
  const testing = payfastMode(env) === "sandbox" ? "?testing=true" : "";
  const response = await fetcher(`https://api.payfast.co.za/subscriptions/${encodeURIComponent(token)}/cancel${testing}`, { method: "PUT", headers });
  if (!response.ok) throw new HttpError(502, "PayFast could not cancel the subscription. Please try again or contact support.");
}
