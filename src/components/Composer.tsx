import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { site } from '../config/site';
import { MicIcon, SendIcon, StopIcon } from './Marks';
import { useSpeechInput } from '../lib/speech';
import { track } from '../lib/analytics';

export type ComposerHandle = { focus: () => void };

type Props = {
  started: boolean;
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
};

export const Composer = forwardRef<ComposerHandle, Props>(function Composer({ started, busy, onSend, onStop }, ref) {
  const [value, setValue] = useState('');
  const [composing, setComposing] = useState(false); // 日本語変換中の Enter で送らない
  const area = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => area.current?.focus() }), []);

  const speech = useSpeechInput({ onText: setValue });

  // AIが回答し始めたら音声入力は止める
  useEffect(() => {
    if (busy) speech.stop();
  }, [busy, speech.stop]);

  useEffect(() => {
    if (speech.error) track('voice_error', { message: speech.error });
  }, [speech.error]);

  const toggleMic = () => {
    if (speech.listening) {
      speech.stop();
      area.current?.focus();
    } else {
      track('voice_start', { started });
      speech.start(value);
    }
  };

  // 入力に合わせて高さを伸ばす（最大5行程度）
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const text = value.trim();
  const over = value.length > site.maxText;
  const canSend = !!text && !busy && !over;

  const submit = () => {
    if (!canSend) return;
    speech.stop();
    onSend(text);
    setValue('');
  };

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="composer-input" className="visually-hidden">
        {started ? site.placeholderReply : site.placeholderFirst}
      </label>
      <div className={`composer-row${over ? ' is-over' : ''}${speech.listening ? ' is-listening' : ''}`}>
        <textarea
          id="composer-input"
          ref={area}
          rows={1}
          value={value}
          placeholder={speech.listening ? '聞き取っています…' : started ? site.placeholderReply : site.placeholderFirst}
          readOnly={speech.listening}
          onChange={(e) => setValue(e.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !composing && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          aria-describedby="composer-note"
        />
        {speech.supported && !busy && (
          <button
            type="button"
            className={`composer-mic${speech.listening ? ' is-on' : ''}`}
            onClick={toggleMic}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? '音声入力を止める' : '音声で入力する'}
            title={speech.listening ? '音声入力を止める' : '音声で入力する'}
          >
            <MicIcon />
          </button>
        )}
        {busy ? (
          <button type="button" className="composer-send composer-stop" onClick={onStop} aria-label="回答を止める">
            <StopIcon />
          </button>
        ) : (
          <button type="submit" className="composer-send" disabled={!canSend} aria-label="送信">
            <SendIcon />
          </button>
        )}
      </div>
      <p className="composer-note" id="composer-note">
        {speech.error ? (
          <span className="composer-over" role="alert">
            {speech.error}
          </span>
        ) : speech.listening ? (
          <span role="status">{site.voiceNote}</span>
        ) : over ? (
          <span className="composer-over">
            {site.maxText}文字以内で入力してください（いま{value.length}文字）
          </span>
        ) : (
          site.note.map((line) => (
            <span key={line} className="composer-note-line">
              {line}
            </span>
          ))
        )}
      </p>
    </form>
  );
});
