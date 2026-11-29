let csrfToken = "";
export function setCsrfToken(token: string) {
  csrfToken = token;
}
export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (sessionStorage.getItem("zubaan-demo-identity"))
    headers.set("X-Zubaan-Demo", "1");
  if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
  return fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
    signal: init.signal ?? AbortSignal.timeout(20000),
  });
}
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const r = await apiFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data;
  try {
    data = await r.json();
  } catch {
    throw Error(
      "The server is waking up or unavailable. Your local draft is safe. Try again shortly.",
    );
  }
  if (!r.ok)
    throw Object.assign(new Error(data.error ?? "Request failed"), {
      status: r.status,
    });
  return data as T;
}
