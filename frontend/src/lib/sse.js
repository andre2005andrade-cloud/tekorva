import { API } from "./api";

/**
 * POSTs JSON and reads a Server-Sent Events stream of {delta}|{done}|{error}.
 * Calls onDelta(fullTextSoFar) as tokens arrive and resolves with the final text.
 */
export async function streamPost(path, body, onDelta, { signal } = {}) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop();
    for (const evt of events) {
      const line = evt.trim();
      if (!line.startsWith("data: ")) continue;
      const data = JSON.parse(line.slice(6));
      if (data.error) throw new Error(data.error);
      if (data.delta) {
        text += data.delta;
        onDelta(text);
      }
    }
  }
  return text;
}
