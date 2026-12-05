// バックエンド（/api/chat）とのやりとり。NDJSON のストリームを1行ずつ読む。

export type Role = 'user' | 'assistant';

export type ApiMessage = { role: Role; content: string };

export type StreamEvent =
  | { t: 'text'; v: string }
  | { t: 'option'; v: string }
  | { t: 'answer' }
  | { t: 'done'; answer: boolean }
  | { t: 'error'; v: string; code?: string };

export class ChatApiError extends Error {
  constructor(message: string, public code?: string, public status?: number) {
    super(message);
  }
}

const NETWORK_ERROR = '通信に失敗しました。電波の良い場所でもう一度お試しください。';

export async function streamChat(
  messages: ApiMessage[],
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ChatApiError(NETWORK_ERROR);
  }

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new ChatApiError(data?.error ?? 'うまく答えられませんでした。もう一度お試しください。', data?.code, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let at: number;
    while ((at = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (!line) continue;
      try {
        onEvent(JSON.parse(line) as StreamEvent);
      } catch {
        /* 壊れた行は捨てる */
      }
    }
  }
  if (buffer.trim()) {
    try {
      onEvent(JSON.parse(buffer) as StreamEvent);
    } catch {
      /* noop */
    }
  }
}
