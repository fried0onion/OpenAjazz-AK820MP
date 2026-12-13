import { useEffect, useState } from 'react';
import { MobileNav, Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { AiDisclaimer } from './components/AiDisclaimer';
import { SiteFooter } from './components/SiteFooter';
import { OverviewPage } from './pages/OverviewPage';
import { LightingPage } from './pages/LightingPage';
import { PerKeyPage } from './pages/PerKeyPage';
import { MusicPage } from './pages/MusicPage';
import { ShortcutsPage } from './pages/ShortcutsPage';
import { KeyMapPage } from './pages/KeyMapPage';
import { MacrosPage } from './pages/MacrosPage';
import { BackupPage } from './pages/BackupPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { isTabId, NAV_ITEMS, type TabId } from './navigation';
import { device, type DeviceState } from './services/deviceService';
import { stopDebugRecording, subscribeDebugRecording } from './debug/debugLog';

const readTabFromHash = (): TabId => {
  const hash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
  return isTabId(hash) ? hash : 'overview';
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(readTabFromHash);
  const [state, setState] = useState<DeviceState>(device.getState());
  const [diagnosticsRecording, setDiagnosticsRecording] = useState(false);

  useEffect(() => device.subscribe(setState), []);
  useEffect(() => subscribeDebugRecording(setDiagnosticsRecording), []);

  useEffect(() => {
    // Re-open a device the user already authorised, without a picker prompt.
    void device.tryReconnect();
  }, []);

  useEffect(() => {
    if (!state.isConnected) {
      stopDebugRecording();
    }
  }, [state.isConnected]);

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const next = tab === 'overview' ? window.location.pathname : `#${tab}`;
      window.history.replaceState(null, '', next);
    }
  };

  useEffect(() => {
    const onHashChange = () => setActiveTab(readTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === '0') {
        selectTab(NAV_ITEMS[9].id);
        return;
      }
      const index = Number(event.key) - 1;
      if (index >= 0 && index < 9) selectTab(NAV_ITEMS[index].id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleConnect = async () => {
    await device.connect();
  };

  const handleDisconnect = async () => {
    await device.disconnect();
    stopDebugRecording();
  };

  const webHidSupported = device.isSupported();

  return (
    <div className="app">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={selectTab}
        isConnected={state.isConnected}
        isConnecting={state.isConnecting}
        detectedModel={state.detectedModel}
        linkKind={state.linkKind}
        battery={state.battery}
        charging={state.onCharger}
        onConnect={() => void handleConnect()}
      />

      <div className="main">
        <div className="main-inner">
          <Header
            activeTab={activeTab}
            isConnected={state.isConnected}
            isConnecting={state.isConnecting}
            detectedModel={state.detectedModel}
            linkKind={state.linkKind}
            battery={state.battery}
            batteryCharging={state.onCharger}
            diagnosticsRecording={diagnosticsRecording}
            onConnect={() => void handleConnect()}
            onDisconnect={() => void handleDisconnect()}
          />

          {!webHidSupported && (
            <div className="welcome" style={{ marginBottom: '1rem', borderLeftColor: 'var(--color-danger)' }}>
              <div>
                <h2>WebHID is not available in this browser</h2>
                <p>
                  Use Google Chrome, Microsoft Edge, Brave or another Chromium browser over HTTPS or{' '}
                  <span className="mono">localhost</span>. Firefox and Safari do not support WebHID.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewPage state={state} onConnect={() => void handleConnect()} />
          )}
          {activeTab === 'lighting' && <LightingPage state={state} />}
          {activeTab === 'perKey' && <PerKeyPage state={state} />}
          {activeTab === 'music' && <MusicPage state={state} />}
          {activeTab === 'shortcuts' && <ShortcutsPage />}
          {activeTab === 'keymap' && <KeyMapPage state={state} />}
          {activeTab === 'macros' && <MacrosPage />}
          {activeTab === 'backup' && <BackupPage state={state} />}
          {activeTab === 'diagnostics' && <DiagnosticsPage state={state} />}
          {activeTab === 'settings' && <SettingsPage state={state} />}

          <AiDisclaimer />
          <SiteFooter />
        </div>
      </div>

      <MobileNav activeTab={activeTab} setActiveTab={selectTab} />
    </div>
  );
}

export default App;
