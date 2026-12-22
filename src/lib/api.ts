export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method ?? (options.body !== undefined ? "POST" : "GET");
  const send = method !== "GET";
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: send ? { "content-type": "application/json" } : undefined,
      body: send ? JSON.stringify(options.body ?? {}) : undefined,
    });
  } catch {
    throw new ApiError("We could not reach the server. Check your connection and try again.", 0, "network");
  }
  const isJson = response.headers.get("content-type")?.includes("application/json") ?? false;
  const data = isJson ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    const fallback = response.status === 404 ? "Not found." : "Something went wrong. Please try again.";
    throw new ApiError((data as { error?: string } | null)?.error ?? fallback, response.status, (data as { code?: string } | null)?.code);
  }
  if (!isJson) throw new ApiError("The server is not available here.", response.status, "no_api");
  return data as T;
}

/** Hand a signed checkout form to PayFast. */
export function postToGateway(checkout: { action: string; fields: Record<string, string> }) {
  const form = document.createElement("form");
  form.method = "post";
  form.action = checkout.action;
  for (const [name, value] of Object.entries(checkout.fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
