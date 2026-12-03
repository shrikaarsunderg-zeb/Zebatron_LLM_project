import React from 'react';
import { CodeBlock } from '../ui/CodeBlock';

interface MarkdownMessageProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded px-1.5 py-0.5 text-[12px] font-mono"
          style={{
            backgroundColor: 'var(--bg-raised)',
            color: 'var(--text-primary)',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold" style={{ color: 'var(--text-primary)' }}>
          {token.slice(2, -2)}
        </strong>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content }) => {
  // Split fenced code blocks first
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-[13px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return (
            <CodeBlock
              key={segIdx}
              code={code.trimEnd()}
              language={lang || 'code'}
              showLineNumbers={false}
            />
          );
        }

        // Parse blocks separated by blank lines
        const blocks = segment
          .trim()
          .split(/\n\n+/)
          .filter(Boolean);

        return blocks.map((block, bIdx) => {
          const lines = block.split('\n').map((l) => l.trimEnd());
          // Detect markdown table
          if (
            lines.length >= 2 &&
            lines[0].includes('|') &&
            /^\|?[\s-:|]+\|?$/.test(lines[1].trim())
          ) {
            const parseRow = (row: string) =>
              row
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((cell) => cell.trim());

            const headers = parseRow(lines[0]);
            const rows = lines.slice(2).map(parseRow);

            return (
              <div key={`${segIdx}-${bIdx}`} className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      {headers.map((h, i) => (
                        <th
                          key={i}
                          className="py-2 pr-4 font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-2.5 pr-4 align-top ${cIdx === 0 ? 'font-medium' : ''}`}
                            style={{
                              color: cIdx === 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          return (
            <p key={`${segIdx}-${bIdx}`} className="whitespace-pre-wrap">
              {renderInline(block)}
            </p>
          );
        });
      })}
    </div>
  );
};
