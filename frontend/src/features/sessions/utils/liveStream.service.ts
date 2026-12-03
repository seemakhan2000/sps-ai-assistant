import { apiFetch } from "@/src/lib/api";

const STREAM_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

/**
 * Streaming answer (SSE). Har token aate hi onToken chalta hai.
 * Login cookie se hota hai, isliye Authorization header nahi chahiye.
 */
export async function askStream(
  sessionId: string,
  body: Record<string, unknown>,
  onToken: (token: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(
    `${STREAM_API_URL}/sessions/${sessionId}/answer/stream`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    }
  );

  if (!res.ok || !res.body) {
    let message = "Answer request failed.";

    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      // response JSON nahi tha
    }

    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const event of events) {
      const line = event.replace(/^data: /, "").trim();

      if (!line || line === "[DONE]") continue;

      let json: { t?: string; error?: string };

      try {
        json = JSON.parse(line);
      } catch {
        continue;
      }

      if (json.error) throw new Error(json.error);
      if (json.t) onToken(json.t);
    }
  }
}


export async function getSttToken(sessionId: string): Promise<string> {
  const res = await apiFetch<{ data?: { token?: string }; token?: string }>(
    `/sessions/${sessionId}/stt-token`
  );

  const token = res?.data?.token ?? res?.token;

  if (!token) throw new Error("Could not get speech token.");

  return token;
}