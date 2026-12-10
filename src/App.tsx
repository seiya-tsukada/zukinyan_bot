import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Composer, type ComposerHandle } from './components/Composer';
import { FreeSpace } from './components/FreeSpace';
import { Header } from './components/Header';
import { Intro } from './components/Intro';
import { Arrow, ZukiMark } from './components/Marks';
import { Markdown } from './components/Markdown';
import { PlaybookPreview, PlaybookSummary } from './components/PlaybookPreview';
import { Thinking } from './components/Thinking';
import { site } from './config/site';
import type { Concern } from './data/concerns';
import { track } from './lib/analytics';
import { ChatApiError, streamChat, type ApiMessage } from './lib/api';

// concern: 悩みのカード（または右の見本）から始めた発言。最初の返事の前に結論サマリを出す
type UserMsg = { id: string; role: 'user'; text: string; concern?: Concern };
type BotMsg = {
  id: string;
  role: 'assistant';
  text: string;
  options: string[];
  answer: boolean;
  status: 'streaming' | 'done';
  stopped?: boolean;
  chosen?: string;
};
type Msg = UserMsg | BotMsg;
type Notice = { message: string; retry: boolean } | null;

const uid = () => Math.random().toString(36).slice(2, 10);

// 会話はこのページの中だけに置き、保存しない。AI に返すときは選択肢・答えの印も元の書式に戻す
function toApi(messages: Msg[]): ApiMessage[] {
  return messages
    .filter((m) => m.role === 'user' || (m.status === 'done' && (m.text || m.options.length)))
    .map((m) => {
      if (m.role === 'user') return { role: 'user', content: m.text };
      const head = m.answer ? '<<ANSWER>>\n' : '';
      const opts = m.options.map((o) => `\n<<OPT>> ${o}`).join('');
      return { role: 'assistant', content: `${head}${m.text.trim()}${opts}` };
    });
}

export default function App() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  // 右側の見本に出している悩み。相談を始めたあとも、選んだカードの見本を残す
  const [activeConcern, setActiveConcern] = useState<Concern | null>(null);
  const previewIdRef = useRef<string | null>(null);
  const showPreview = useCallback((c: Concern) => {
    if (previewIdRef.current === c.id) return;
    previewIdRef.current = c.id;
    setActiveConcern(c);
    track('preview_view', { playbook: c.playbook.id });
  }, []);
  const abortRef = useRef<AbortController | null>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const started = messages.length > 0;
  const answered = messages.some((m) => m.role === 'assistant' && m.answer);
  const last = messages[messages.length - 1];

  // スマホで会話の中にフリースペースを出す位置（1回だけ）: 「答え」の印が付いた返事、
  // それが無ければ N 回目に書き終わった返事のあと
  const inlineFreeSpaceAt = (() => {
    if (!site.showInlineFreeSpace) return undefined;
    const done = messages.filter((m): m is BotMsg => m.role === 'assistant' && m.status === 'done');
    return (done.find((m) => m.answer) ?? done[site.inlineFreeSpaceAfterReplies - 1])?.id;
  })();

  useEffect(() => {
    document.title = site.documentTitle;
  }, []);

  // 下の方を見ているときだけ、新しい文字に合わせて追いかける
  useEffect(() => {
    const onScroll = () => {
      const gap = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      stickToBottom.current = gap < 160;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    if (stickToBottom.current) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, notice]);

  const updateBot = (id: string, fn: (m: BotMsg) => BotMsg) =>
    setMessages((list) => list.map((m) => (m.id === id && m.role === 'assistant' ? fn(m) : m)));

  const run = useCallback(async (history: Msg[]) => {
    const botId = uid();
    const bot: BotMsg = { id: botId, role: 'assistant', text: '', options: [], answer: false, status: 'streaming' };
    setMessages([...history, bot]);
    setBusy(true);
    setNotice(null);
    stickToBottom.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    let failed: { message: string; retry: boolean } | null = null;
    let gotSomething = false;

    try {
      await streamChat(
        toApi(history),
        (e) => {
          if (e.t === 'text') {
            gotSomething = true;
            updateBot(botId, (m) => ({ ...m, text: m.text + e.v }));
          } else if (e.t === 'option') {
            gotSomething = true;
            updateBot(botId, (m) => ({ ...m, options: [...m.options, e.v] }));
          } else if (e.t === 'answer') {
            updateBot(botId, (m) => ({ ...m, answer: true }));
            track('chat_answer');
          } else if (e.t === 'error') {
            failed = { message: e.v, retry: e.code !== 'NOT_CONFIGURED' && e.code !== 'NO_CREDIT' };
          }
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        // 「止める」を押したとき: 書けたところまでは残す
        if (gotSomething) updateBot(botId, (m) => ({ ...m, status: 'done', stopped: true }));
        else setMessages((list) => list.filter((m) => m.id !== botId));
        return;
      }
      const e = err as ChatApiError;
      failed = { message: e.message, retry: e.status !== 429 && e.code !== 'NOT_CONFIGURED' && e.status !== 400 };
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setBusy(false);
      }
    }

    if (failed || !gotSomething) {
      // 途中で失敗した返事は消して、もう一度送れるようにする
      setMessages((list) => list.filter((m) => m.id !== botId));
      setNotice(failed ?? { message: 'うまく答えられませんでした。もう一度お試しください。', retry: true });
      track('chat_error', { message: (failed as Notice)?.message });
    } else {
      updateBot(botId, (m) => ({ ...m, status: 'done' }));
    }
  }, []);

  const send = (text: string, kind: 'typed' | 'concern' | 'preview' | 'option' | 'hint', concern?: Concern) => {
    if (busy) return;
    const user: UserMsg = { id: uid(), role: 'user', text, concern };
    let history = messages;
    if (kind === 'option' && last?.role === 'assistant') {
      history = messages.map((m) => (m.id === last.id ? { ...(m as BotMsg), chosen: text } : m));
    }
    if (!started) track('chat_start', { kind });
    track(kind === 'hint' ? 'chat_hint' : kind === 'option' ? 'chat_option' : 'chat_send', { kind });
    void run([...history, user]);
  };

  const retry = () => {
    // 最後の利用者の発言をもう一度送る
    if (busy || last?.role !== 'user') return;
    void run(messages);
  };

  const stop = () => {
    abortRef.current?.abort();
    track('chat_stop');
  };

  const reset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setMessages([]);
    setNotice(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="app">
      <Header onHome={reset} />
      <div className="layout">
        <main className={`chat${started ? ' is-started' : ''}`}>
          <div className="chat-body">
            {!started && (
              <Intro onPick={(c) => send(c.text, 'concern', c)} active={activeConcern} onActive={showPreview} />
            )}

            {started && (
              <ol className="log" aria-live="polite">
                {messages.map((m, idx) => {
                  if (m.role === 'user') {
                    return [
                      <li key={m.id} className="msg msg--user">
                        <p className="bubble">{m.text}</p>
                      </li>,
                      m.concern && (
                        <li key={`${m.id}-summary`} className="msg msg--summary">
                          <PlaybookSummary concern={m.concern} />
                        </li>
                      ),
                    ];
                  }
                  const isLast = idx === messages.length - 1;
                  const thinking = m.status === 'streaming' && !m.text && !m.options.length;
                  const showHint =
                    isLast && m.status === 'done' && !m.answer && !m.options.length && !answered && !busy;
                  return (
                    <li key={m.id} className={`msg msg--bot${m.answer ? ' is-answer' : ''}`}>
                      {thinking ? (
                        <Thinking />
                      ) : (
                        <div className="bot">
                          <div className="bot-body">
                            <Markdown text={m.text} />
                            {m.stopped && <p className="msg-stopped">（回答を途中で止めました）</p>}
                            {m.options.length > 0 && (
                              <ul className="options">
                                {m.options.map((o, i) => (
                                  <li key={i} style={{ animationDelay: `${i * 80}ms` }}>
                                    <button
                                      type="button"
                                      className={`option${m.chosen === o ? ' is-chosen' : ''}`}
                                      disabled={!isLast || busy || m.status !== 'done'}
                                      onClick={() => send(o, 'option')}
                                    >
                                      <span>{o}</span>
                                      <Arrow className="tick" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {showHint && (
                              <button type="button" className="hint" onClick={() => send(site.hintMessage, 'hint')}>
                                <span>{site.hintLabel}</span>
                                <Arrow className="tick" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {/* スマホでは答えのあとに、会話の中でフリースペースを出す */}
                      {m.id === inlineFreeSpaceAt && <FreeSpace place="inline" />}
                    </li>
                  );
                })}
              </ol>
            )}

            {notice && (
              <div className="notice" role="alert">
                <ZukiMark size={18} />
                <p>{notice.message}</p>
                {notice.retry && (
                  <button type="button" onClick={retry}>
                    もう一度送る
                  </button>
                )}
              </div>
            )}
            <div ref={endRef} className="log-end" />
          </div>

          <div className="composer-wrap">
            <Composer
              ref={composerRef}
              started={started}
              busy={busy}
              onSend={(t) => send(t, 'typed')}
              onStop={stop}
            />
          </div>
        </main>

        <aside className="aside" aria-label="ご案内">
          <div className="aside-sticky">
            <PlaybookPreview
              concern={activeConcern}
              started={started}
              onPick={(c) => send(c.text, 'preview', c)}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
