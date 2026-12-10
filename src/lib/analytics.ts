// 計測のモック。GA4 / Vercel Analytics などに差し替えるときは Tracker を実装して setTracker() する。
export type TrackEvent =
  | 'chat_start'
  | 'chat_send'
  | 'chat_hint'
  | 'chat_option'
  | 'chat_answer'
  | 'chat_error'
  | 'chat_stop'
  | 'concern_reshuffle'
  | 'preview_view'
  | 'freespace_click'
  | 'header_link_click'
  | 'voice_start'
  | 'voice_error';

export interface Tracker {
  track(event: TrackEvent, params?: Record<string, unknown>): void;
}

class ConsoleTracker implements Tracker {
  track(event: TrackEvent, params?: Record<string, unknown>) {
    if (import.meta.env.DEV) console.debug('[analytics:mock]', event, params ?? {});
  }
}

let tracker: Tracker = new ConsoleTracker();

export function setTracker(t: Tracker) {
  tracker = t;
}

export function track(event: TrackEvent, params?: Record<string, unknown>) {
  try {
    tracker.track(event, params);
  } catch {
    /* 計測の失敗で画面を止めない */
  }
}
