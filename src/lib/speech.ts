// 音声入力: ブラウザ標準の Web Speech API（SpeechRecognition）を使う。API契約・キーは不要。
// 対応: Chrome / Edge / Safari（macOS・iOS）。Firefox など未対応のブラウザではマイクボタン自体を出さない。
// 注意: 実際の認識はブラウザ側のサービスで行われる（Chrome / Edge はクラウド、Safari は Apple の音声認識）。
import { useCallback, useEffect, useRef, useState } from 'react';

// lib.dom に型が無い環境向けの最小限の型
type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; length: number; [i: number]: RecognitionAlternative };
type RecognitionEvent = { resultIndex: number; results: { length: number; [i: number]: RecognitionResult } };
type RecognitionErrorEvent = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechSupported = getCtor() !== null;

const ERROR_TEXT: Record<string, string> = {
  'not-allowed': 'マイクの使用が許可されていません。ブラウザの設定でマイクを許可してください。',
  'service-not-allowed': 'このブラウザでは音声入力を使えません。（Safari は「Siri」をオンにすると使えます）',
  'audio-capture': 'マイクが見つかりません。接続を確認してください。',
  network: '音声認識サービスにつながりませんでした。通信環境を確認してください。',
  'no-speech': '声が聞き取れませんでした。もう一度お試しください。',
  'language-not-supported': 'このブラウザでは日本語の音声入力に対応していません。',
};

type Options = {
  // 確定・途中の文字が変わるたびに呼ぶ。text は「録音開始前の入力 + 今回の認識結果」
  onText: (text: string) => void;
};

export function useSpeechInput({ onText }: Options) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const stop = useCallback(() => {
    rec.current?.stop();
  }, []);

  const start = useCallback((baseText: string) => {
    const Ctor = getCtor();
    if (!Ctor || rec.current) return;
    setError(null);

    const r = new Ctor();
    r.lang = 'ja-JP';
    r.continuous = true; // 息継ぎで止めず、ボタンを押し直すまで聞き続ける
    r.interimResults = true; // 話している途中の文字も見せる
    r.maxAlternatives = 1;

    // 既存の入力のあとに続けて書く
    const prefix = baseText;
    let finalText = '';

    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? '';
        if (res.isFinal) finalText += t;
        else interim += t;
      }
      onTextRef.current(prefix + finalText + interim);
    };
    r.onerror = (e) => {
      if (e.error === 'aborted') return;
      setError(ERROR_TEXT[e.error] ?? `音声入力でエラーが起きました（${e.error}）`);
    };
    r.onend = () => {
      // 途中結果のまま終わった場合も、確定分だけ残す
      onTextRef.current(prefix + finalText);
      rec.current = null;
      setListening(false);
    };

    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      setError('音声入力を開始できませんでした。');
    }
  }, []);

  // 画面を離れるときは必ずマイクを止める
  useEffect(() => () => rec.current?.abort(), []);

  return { supported: speechSupported, listening, error, start, stop, clearError: () => setError(null) };
}
