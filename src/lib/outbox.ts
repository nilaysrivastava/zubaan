// Day-off, advance and extra-work logs said while offline wait here, on this
// phone, until the connection is back. They are not shared until they're sent,
// and the other person still has to confirm them, so sending one later against
// a newer record is safe. Nothing else is queued.
export type Queued = {
  id: string;
  rowId: string;
  command: { kind: "entry"; [k: string]: unknown };
  label: string;
  at: string;
};
const key = (userId: string) => `zubaan.outbox.${userId}`;
export function loadOutbox(userId: string): Queued[] {
  try {
    const items = JSON.parse(localStorage.getItem(key(userId)) ?? "[]");
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}
export function saveOutbox(userId: string, items: Queued[]) {
  try {
    if (items.length) localStorage.setItem(key(userId), JSON.stringify(items));
    else localStorage.removeItem(key(userId));
  } catch {}
}
// A request that never got an HTTP answer (offline, DNS, server asleep behind
// the proxy) can be retried. An HTTP error with a status is a real refusal.
export function isConnectionError(error: unknown) {
  return (
    error instanceof TypeError ||
    (error instanceof Error && !("status" in error))
  );
}
export async function flushOutbox(
  items: Queued[],
  send: (item: Queued) => Promise<void>,
): Promise<{ sent: Queued[]; failed: Queued[]; left: Queued[] }> {
  const sent: Queued[] = [],
    failed: Queued[] = [];
  let i = 0;
  for (; i < items.length; i++) {
    try {
      await send(items[i]);
      sent.push(items[i]);
    } catch (error) {
      if (isConnectionError(error)) break; // still offline: keep the rest
      failed.push(items[i]);
    }
  }
  return { sent, failed, left: items.slice(i) };
}
