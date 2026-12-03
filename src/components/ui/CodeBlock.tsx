import React, { useState } from 'react';
import { Check, Copy, ChevronsUpDown } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  language?: string;
  languages?: string[];
  onLanguageChange?: (lang: string) => void;
  showLineNumbers?: boolean;
  fadeBottom?: boolean;
  maxHeightClass?: string;
}

function highlightLine(line: string): React.ReactNode[] {
  // Simple tokenizer for Python / JS / cURL / HTML snippets
  const tokenRegex =
    /(#.*$|\/\/.*$|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b(?:from|import|as|const|let|var|await|async|return|if|for|in|print|function|true|false|True|False|None|null|curl)\b|\b(?:OpenAI|os|client|responses|create|chat|completions|document|getElementById|console|log)\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let color = 'var(--text-primary)';
    if (token.startsWith('#') || token.startsWith('//') || token.startsWith('/*')) {
      color = '#7C787C';
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      color = '#E09F7D';
    } else if (
      /^(from|import|as|const|let|var|await|async|return|if|for|in|print|function|true|false|True|False|None|null|curl)$/.test(
        token
      )
    ) {
      color = '#C792EA';
    } else if (
      /^(OpenAI|os|client|responses|create|chat|completions|document|getElementById|console|log)$/.test(token)
    ) {
      color = '#82AAFF';
    }

    parts.push(
      <span key={key++} style={{ color }}>
        {token}
      </span>
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [' '];
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  languages,
  onLanguageChange,
  showLineNumbers = true,
  fadeBottom = false,
  maxHeightClass,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const lines = code.split('\n');

  return (
    <div
      className="relative overflow-hidden rounded-lg"
      style={{
        backgroundColor: 'var(--bg-code)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      {(language || languages) && (
        <div
          className="flex items-center justify-between px-3.5 py-2 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {languages && onLanguageChange ? (
            <div className="relative inline-flex items-center">
              <select
                aria-label="Code language"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="appearance-none bg-transparent pr-5 text-[12px] font-medium cursor-pointer focus:outline-none"
                style={{ color: 'var(--text-muted)' }}
              >
                {languages.map((lang) => (
                  <option key={lang} value={lang} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }}>
                    {lang}
                  </option>
                ))}
              </select>
              <ChevronsUpDown
                className="pointer-events-none absolute right-0 h-3 w-3"
                style={{ color: 'var(--text-muted)' }}
              />
            </div>
          ) : (
            <span className="text-[12px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {language}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code"
            className="inline-flex items-center gap-1 rounded p-1 transition-colors cursor-pointer hover:bg-white/5"
            style={{ color: copied ? 'var(--chart-green)' : 'var(--text-muted)' }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}

      {!language && !languages && (
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded p-1.5 transition-colors cursor-pointer hover:bg-white/10"
          style={{
            backgroundColor: 'rgba(23, 23, 26, 0.85)',
            color: copied ? 'var(--chart-green)' : 'var(--text-muted)',
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      )}

      <div className={`overflow-x-auto px-3.5 py-3 text-[12px] leading-[1.6] font-mono ${maxHeightClass ?? ''}`}>
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx}>
                {showLineNumbers && (
                  <td
                    className="select-none pr-4 text-right align-top w-7"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    {idx + 1}
                  </td>
                )}
                <td className="whitespace-pre align-top" style={{ color: 'var(--text-primary)' }}>
                  {highlightLine(line)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {fadeBottom && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
          style={{
            background: 'linear-gradient(to bottom, transparent, rgba(11, 11, 13, 0.96))',
          }}
        />
      )}
    </div>
  );
};
