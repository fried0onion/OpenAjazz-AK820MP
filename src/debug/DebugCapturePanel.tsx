import React, { useEffect, useState } from 'react';
import { Bug, Download, Radio, ShieldCheck, Square, Trash2 } from 'lucide-react';
import { device } from '../services/deviceService';
import {
  clearDebugLog,
  debugLog,
  downloadDebugLog,
  isDebugRecording,
  startDebugRecording,
  stopDebugRecording,
  subscribeDebugLog,
  subscribeDebugRecording,
  type DebugEntry,
} from './debugLog';

interface DebugCapturePanelProps {
  isConnected: boolean;
  linkKind: 'wired' | 'wireless' | null;
}

export const DebugCapturePanel: React.FC<DebugCapturePanelProps> = ({ isConnected, linkKind }) => {
  const [entries, setEntries] = useState<DebugEntry[]>([]);
  const [recording, setRecording] = useState(isDebugRecording());
  const [status, setStatus] = useState('');

  useEffect(() => subscribeDebugLog(setEntries), []);
  useEffect(() => subscribeDebugRecording(setRecording), []);

  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (!isConnected && recording) {
      stopDebugRecording();
      setStatus('Capture stopped because the keyboard disconnected.');
    }
  }, [isConnected, recording]);
  /* oxlint-enable react/set-state-in-effect */

  const handleStart = () => {
    startDebugRecording();
    setRecording(true);
    setStatus('Capture started. Reproduce the issue, then download the JSON file.');
    debugLog('session', 'capture-context', { isConnected, linkKind });
    void device.refreshStatus();
  };

  const handleStop = () => {
    stopDebugRecording();
    setRecording(false);
    setStatus('Capture stopped. You can still download or clear the collected log.');
  };

  const handleDownload = () => {
    if (entries.length === 0) {
      setStatus('There are no entries to download yet.');
      return;
    }
    downloadDebugLog();
    setStatus('Diagnostics JSON downloaded. Review it before attaching to a ticket.');
  };

  const handleClear = () => {
    clearDebugLog();
    setStatus('Diagnostics log cleared.');
  };

  const recent = entries.slice(-150).reverse();

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>
            <Bug size={15} strokeWidth={1.8} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Diagnostics capture
          </h3>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.78rem' }}>
            Opt-in. Records this app&apos;s HID packets and actions in this tab only. Nothing is
            uploaded; you choose if and when to download it.
          </p>
        </div>
        <div className="row">
          <button
            type="button"
            className={`btn sm ${recording ? 'danger' : 'primary'}`}
            onClick={recording ? handleStop : handleStart}
            disabled={!isConnected}
          >
            {recording ? <Square size={14} /> : <Radio size={14} />}
            {recording ? 'Stop capture' : 'Start capture'}
          </button>
          <button type="button" className="btn sm" onClick={handleDownload} disabled={entries.length === 0}>
            <Download size={14} />
            Download JSON
          </button>
          <button type="button" className="btn sm" onClick={handleClear} disabled={entries.length === 0}>
            <Trash2 size={14} />
            Clear
          </button>
        </div>
      </div>

      {!isConnected && (
        <p className="inline-note">
          <ShieldCheck size={15} strokeWidth={1.8} />
          Connect the keyboard to start a capture. Recording is always opt-in and stays in this
          browser tab.
        </p>
      )}

      {status && <p className="inline-note success">{status}</p>}

      <div className="log-well" style={{ height: 300, overflowY: 'auto' }}>
        {recent.length === 0 ? (
          <p className="hint" style={{ padding: '2rem 0' }}>
            No entries captured yet.
          </p>
        ) : (
          recent.map((entry, index) => {
            const data = entry.data === undefined ? '' : JSON.stringify(entry.data);
            return (
              <div key={`${entry.t}-${index}`} className="log-line">
                <span className="log-index">{entry.t.slice(11, 19)}</span>
                <span className="badge" style={{ marginRight: 6 }}>{entry.cat}</span>
                <span>{entry.msg}</span>
                {data && <span className="faint">{data.length > 220 ? `${data.slice(0, 220)}…` : data}</span>}
              </div>
            );
          })
        )}
      </div>

      <div className="row between mono faint" style={{ fontSize: '0.7rem' }}>
        <span>{entries.length} entries · {recording ? 'recording' : 'idle'}</span>
        <span>may contain raw HID bytes — review before sharing</span>
      </div>
    </section>
  );
};
