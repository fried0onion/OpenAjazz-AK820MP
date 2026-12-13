import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Terminal, Trash2 } from 'lucide-react';

interface LogViewerProps {
  logs: string[];
  onClear: () => void;
}

export const LogViewer: React.FC<LogViewerProps> = ({ logs, onClear }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  const handleCopy = () => {
    if (logs.length === 0) return;
    void navigator.clipboard.writeText(logs.join('\n'));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>
            <Terminal size={15} strokeWidth={1.8} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Packet log
          </h3>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.78rem' }}>
            Hub, status and command traffic from this browser tab. Capped at 800 lines.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn sm" onClick={handleCopy} disabled={logs.length === 0}>
            {copied ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button type="button" className="btn sm danger" onClick={onClear} disabled={logs.length === 0}>
            <Trash2 size={14} />
            Clear
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="log-well"
        style={{ height: 380, overflowY: 'auto' }}
      >
        {logs.length === 0 ? (
          <p className="hint" style={{ padding: '2rem 0' }}>
            No traffic recorded yet.
          </p>
        ) : (
          logs.map((line, index) => {
            const isError = /error|failed|timeout|refus/i.test(line);
            const isRx = line.includes(' RX ');
            const isTx = line.includes(' TX ');
            return (
              <div
                key={`${index}-${line.slice(0, 24)}`}
                className={`log-line ${isError ? 'error' : isRx ? 'rx' : isTx ? 'tx' : ''}`}
              >
                <span className="log-index">{String(index + 1).padStart(3, '0')}</span>
                <span>{line}</span>
              </div>
            );
          })
        )}
      </div>

      <div className="row between mono faint" style={{ fontSize: '0.7rem' }}>
        <span>{logs.length} entries</span>
        <span>local only · nothing uploaded</span>
      </div>
    </section>
  );
};
