import { memo, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// AI の返事を Markdown として表示する（見出し・箇条書き・表・コード・引用・リンク）。
// HTML タグはそのまま文字として表示し、実行はしない（react-markdown の既定の動き）。

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: ReactNode } }).props.children);
  return '';
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(textOf(children).replace(/\n$/, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* クリップボードが使えない環境では何もしない */
    }
  };
  return (
    <div className="md-pre">
      <button type="button" className="md-copy" onClick={copy} aria-label="コードをコピー">
        {copied ? 'コピーしました' : 'コピー'}
      </button>
      <pre>{children}</pre>
    </div>
  );
}

const components: Components = {
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  table: ({ children }) => (
    <div className="md-table">
      <table>{children}</table>
    </div>
  ),
};

// 書いている途中の閉じていない ** は記号を見せない
const tidy = (text: string) => text.replace(/(^|[^*])\*$/, '$1');

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {tidy(text)}
      </ReactMarkdown>
    </div>
  );
});
