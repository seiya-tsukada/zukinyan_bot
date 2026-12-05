// 空行で段落に分け、**で囲んだ所だけ太字にする。書いている途中の閉じていない ** は記号を見せない
export function RichText({ text }: { text: string }) {
  const parts = text
    .replace(/(^|[^*])\*$/, '$1')
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean);
  return (
    <>
      {parts.map((para, i) => (
        <p key={i} className="msg-text">
          {para.split(/\*\*(.+?)\*\*/g).map((seg, j) => {
            if (!seg) return null;
            if (j % 2) return <strong key={j}>{seg}</strong>;
            return seg
              .replace(/\*\*/g, '')
              .split('\n')
              .map((line, k, arr) => (
                <span key={`${j}-${k}`}>
                  {line}
                  {k < arr.length - 1 && <br />}
                </span>
              ));
          })}
        </p>
      ))}
    </>
  );
}
