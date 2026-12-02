import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, Terminal } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  return (
    <div style={styles.wrapper}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            if (!inline && (match || codeString.includes('\n'))) {
              return <CodeBlock language={language} code={codeString} />;
            }

            return (
              <code style={styles.inlineCode} {...props}>
                {children}
              </code>
            );
          },
          p({ children }) {
            return <p style={styles.paragraph}>{children}</p>;
          },
          h1({ children }) {
            return <h1 style={styles.h1}>{children}</h1>;
          },
          h2({ children }) {
            return <h2 style={styles.h2}>{children}</h2>;
          },
          h3({ children }) {
            return <h3 style={styles.h3}>{children}</h3>;
          },
          ul({ children }) {
            return <ul style={styles.list}>{children}</ul>;
          },
          ol({ children }) {
            return <ol style={styles.orderedList}>{children}</ol>;
          },
          li({ children }) {
            return <li style={styles.listItem}>{children}</li>;
          },
          table({ children }) {
            return (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>{children}</table>
              </div>
            );
          },
          th({ children }) {
            return <th style={styles.th}>{children}</th>;
          },
          td({ children }) {
            return <td style={styles.td}>{children}</td>;
          },
          blockquote({ children }) {
            return <blockquote style={styles.blockquote}>{children}</blockquote>;
          },
          a({ href, children }) {
            return (
              <a 
                href={href} 
                target="_blank" 
                rel="noopener noreferrer" 
                style={styles.link}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  return (
    <div style={styles.codeContainer}>
      <div style={styles.codeHeader}>
        <div style={styles.langBadge}>
          <Terminal size={12} color="var(--text-muted)" />
          <span style={styles.codeLang}>{language || 'code'}</span>
        </div>
        <button onClick={handleCopy} style={styles.copyBtn} title="Copy code snippet">
          {copied ? (
            <>
              <Check size={12} color="var(--accent-primary)" />
              <span style={{ color: 'var(--accent-primary)' }}>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre style={styles.pre}>
        <code>{code}</code>
      </pre>
    </div>
  );
};

const styles: { [key: string]: React.CSSProperties } = {
  wrapper: {
    width: '100%',
    lineHeight: 1.65,
    fontSize: '0.88rem',
    color: 'var(--text-primary)',
  },
  paragraph: {
    margin: '0 0 12px 0',
    color: 'var(--text-primary)',
  },
  h1: {
    fontSize: '1.25rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
    margin: '16px 0 8px 0',
  },
  h2: {
    fontSize: '1.1rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    margin: '14px 0 6px 0',
  },
  h3: {
    fontSize: '0.98rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    margin: '12px 0 4px 0',
  },
  inlineCode: {
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: '0.82em',
    padding: '2px 6px',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--bg-surface-hover)',
    color: 'var(--badge-emerald-text)',
    border: '1px solid var(--border-subtle)',
  },
  codeContainer: {
    margin: '12px 0',
    borderRadius: 'var(--radius-md)',
    overflow: 'hidden',
    border: '1px solid var(--border-subtle)',
    backgroundColor: '#090a0f',
  },
  codeHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 12px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderBottom: '1px solid var(--border-subtle)',
  },
  langBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  codeLang: {
    fontSize: '0.72rem',
    fontFamily: 'JetBrains Mono, monospace',
    color: 'var(--text-muted)',
    textTransform: 'lowercase',
  },
  copyBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    background: 'transparent',
    border: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    fontSize: '0.72rem',
    padding: '3px 7px',
    borderRadius: 'var(--radius-sm)',
    transition: 'all 0.15s ease',
  },
  pre: {
    margin: 0,
    padding: '12px 14px',
    overflowX: 'auto',
    backgroundColor: 'transparent',
    color: '#e2e8f0',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: '0.80rem',
    lineHeight: 1.55,
  },
  list: {
    margin: '0 0 12px 20px',
    padding: 0,
    color: 'var(--text-primary)',
  },
  orderedList: {
    margin: '0 0 12px 20px',
    padding: 0,
    color: 'var(--text-primary)',
  },
  listItem: {
    margin: '4px 0',
    color: 'var(--text-primary)',
  },
  tableWrapper: {
    overflowX: 'auto',
    margin: '12px 0',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-subtle)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.82rem',
    textAlign: 'left',
  },
  th: {
    padding: '8px 12px',
    backgroundColor: 'var(--bg-surface-hover)',
    color: 'var(--text-primary)',
    fontWeight: 600,
    borderBottom: '1px solid var(--border-subtle)',
  },
  td: {
    padding: '8px 12px',
    borderBottom: '1px solid var(--border-subtle)',
    color: 'var(--text-secondary)',
  },
  blockquote: {
    margin: '12px 0',
    padding: '8px 14px',
    borderLeft: '3px solid var(--accent-primary)',
    backgroundColor: 'var(--accent-subtle)',
    borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
    color: 'var(--text-secondary)',
    fontStyle: 'italic',
  },
  link: {
    color: 'var(--accent-primary)',
    textDecoration: 'none',
    borderBottom: '1px dotted var(--accent-primary)',
  },
};
