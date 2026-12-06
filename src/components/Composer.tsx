import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { site } from '../config/site';
import { SendIcon, StopIcon } from './Marks';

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
      <div className={`composer-row${over ? ' is-over' : ''}`}>
        <textarea
          id="composer-input"
          ref={area}
          rows={1}
          value={value}
          placeholder={started ? site.placeholderReply : site.placeholderFirst}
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
        {over ? (
          <span className="composer-over">
            {site.maxText}文字以内で入力してください（いま{value.length}文字）
          </span>
        ) : (
          site.note
        )}
      </p>
    </form>
  );
});
