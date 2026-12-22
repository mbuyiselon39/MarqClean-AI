/** Drives the API handler with cookies, like a browser. */
import type { Env } from "../server/core";
import { handleRequest } from "../server/app";
import { deriveAuthKey } from "../shared/kdf";
import { createTestD1 } from "./d1";

export const BASE = "https://app.example";

export function createApp(env: Partial<Env> = {}) {
  const d1 = createTestD1();
  const pending: Promise<unknown>[] = [];
  const fullEnv: Env = { DB: d1 as unknown as Env["DB"], DEV_EXPOSE_LINKS: "1", ...env };

  function client(ip = "10.0.0.1") {
    let cookie = "";
    const call = async <T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      const init: RequestInit = {
        method,
        headers: {
          host: "app.example",
          "cf-connecting-ip": ip,
          ...(cookie ? { cookie } : {}),
          ...(method !== "GET" ? { origin: BASE } : {}),
          ...(body !== undefined && typeof body !== "string" ? { "content-type": "application/json" } : {}),
          ...headers,
        },
        ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
      };
      const response = await handleRequest(new Request(`${BASE}${path}`, init), fullEnv, (p) => pending.push(p));
      const setCookie = response.headers.get("set-cookie");
      if (setCookie) cookie = setCookie.split(";")[0];
      const type = response.headers.get("content-type") ?? "";
      const data = type.includes("application/json") ? await response.json() : new Uint8Array(await response.arrayBuffer());
      return { status: response.status, data: data as T, headers: response.headers };
    };
    return { call, cookie: () => cookie };
  }

  async function signUp(email: string, name = "Test User", password = "correct horse battery") {
    const c = client();
    const key = await deriveAuthKey(password, email, 1000);
    const res = await c.call("POST", "/api/auth/signup", { name, email, key });
    if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.data)}`);
    return { ...c, key, me: res.data, devLink: res.data.devLink as string };
  }

  return { d1, client, signUp, env: fullEnv, settle: () => Promise.all(pending.splice(0)) };
}
