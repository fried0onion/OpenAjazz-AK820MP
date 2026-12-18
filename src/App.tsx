import { useCallback, useEffect, useState } from 'react';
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
import { bluetoothBattery, type BluetoothBatteryState } from './services/bluetoothBattery';
import { stopDebugRecording, subscribeDebugRecording } from './debug/debugLog';

const WRITE_TABS: TabId[] = ['lighting', 'perKey', 'music', 'backup', 'settings'];

const readTabFromHash = (): TabId => {
  const hash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
  return isTabId(hash) ? hash : 'overview';
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(readTabFromHash);
  const [state, setState] = useState<DeviceState>(device.getState());
  const [bluetooth, setBluetooth] = useState<BluetoothBatteryState>(bluetoothBattery.getState());
  const [diagnosticsRecording, setDiagnosticsRecording] = useState(false);
  const bluetoothOnly = bluetooth.connected && !state.isConnected;
  const disabledTabs = bluetoothOnly ? WRITE_TABS : [];
  const shownTab = bluetoothOnly && WRITE_TABS.includes(activeTab) ? 'overview' : activeTab;

  useEffect(() => device.subscribe(setState), []);
  useEffect(() => bluetoothBattery.subscribe(setBluetooth), []);
  useEffect(() => subscribeDebugRecording(setDiagnosticsRecording), []);

  useEffect(() => {
    // Re-open previously authorised WebHID / Bluetooth devices without a picker.
    void device.tryReconnect();
    void bluetoothBattery.tryReconnect();
  }, []);

  useEffect(() => {
    if (!state.isConnected) {
      stopDebugRecording();
    }
  }, [state.isConnected]);

  const selectTab = useCallback(
    (tab: TabId) => {
      const target = bluetoothOnly && WRITE_TABS.includes(tab) ? 'overview' : tab;
      setActiveTab(target);
      if (typeof window !== 'undefined') {
        const next = target === 'overview' ? window.location.pathname : `#${target}`;
        window.history.replaceState(null, '', next);
      }
    },
    [bluetoothOnly],
  );

  useEffect(() => {
    if (bluetoothOnly && WRITE_TABS.includes(activeTab) && typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [bluetoothOnly, activeTab]);

  useEffect(() => {
    const onHashChange = () => {
      const tab = readTabFromHash();
      if (bluetoothOnly && WRITE_TABS.includes(tab)) return;
      setActiveTab(tab);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [bluetoothOnly]);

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
      const pick = (index: number) => {
        const item = NAV_ITEMS[index];
        if (bluetoothOnly && WRITE_TABS.includes(item.id)) return;
        selectTab(item.id);
      };
      if (event.key === '0') {
        pick(9);
        return;
      }
      const index = Number(event.key) - 1;
      if (index >= 0 && index < 9) pick(index);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bluetoothOnly, selectTab]);

  const handleConnect = async () => {
    await device.connect();
  };

  const handleDisconnect = async () => {
    await device.disconnect();
    stopDebugRecording();
  };

  const handleConnectBluetooth = async () => {
    await bluetoothBattery.connect();
  };

  const handleDisconnectBluetooth = async () => {
    await bluetoothBattery.disconnect();
  };

  const webHidSupported = device.isSupported();

  return (
    <div className="app">
      <Sidebar
        activeTab={shownTab}
        setActiveTab={selectTab}
        isConnected={state.isConnected}
        isConnecting={state.isConnecting}
        detectedModel={state.detectedModel}
        linkKind={state.linkKind}
        battery={state.battery}
        charging={state.onCharger}
        bluetoothConnected={bluetooth.connected}
        bluetoothBattery={bluetooth.battery}
        bluetoothName={bluetooth.deviceName}
        disabledTabs={disabledTabs}
        onConnect={() => void handleConnect()}
      />

      <div className="main">
        <div className="main-inner">
          <Header
            activeTab={shownTab}
            isConnected={state.isConnected}
            isConnecting={state.isConnecting}
            detectedModel={state.detectedModel}
            linkKind={state.linkKind}
            battery={state.battery}
            batteryCharging={state.onCharger}
            diagnosticsRecording={diagnosticsRecording}
            bluetoothConnected={bluetooth.connected}
            bluetoothBattery={bluetooth.battery}
            bluetoothName={bluetooth.deviceName}
            bluetoothOnly={bluetoothOnly}
            bluetoothConnecting={bluetooth.connecting}
            bluetoothSupported={bluetooth.supported}
            onConnect={() => void handleConnect()}
            onConnectBluetooth={() => void handleConnectBluetooth()}
            onDisconnect={() => void handleDisconnect()}
            onDisconnectBluetooth={() => void handleDisconnectBluetooth()}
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

          <div id={`panel-${shownTab}`} role="tabpanel">
          {shownTab === 'overview' && (
            <OverviewPage
              state={state}
              bluetooth={bluetooth}
              bluetoothOnly={bluetoothOnly}
              onConnect={() => void handleConnect()}
              onConnectBluetooth={() => void handleConnectBluetooth()}
            />
          )}
          {shownTab === 'lighting' && <LightingPage state={state} />}
          {shownTab === 'perKey' && <PerKeyPage state={state} />}
          {shownTab === 'music' && <MusicPage state={state} />}
          {shownTab === 'shortcuts' && <ShortcutsPage />}
          {shownTab === 'keymap' && <KeyMapPage state={state} />}
          {shownTab === 'macros' && <MacrosPage />}
          {shownTab === 'backup' && <BackupPage state={state} />}
          {shownTab === 'diagnostics' && <DiagnosticsPage state={state} bluetooth={bluetooth} />}
          {shownTab === 'settings' && <SettingsPage state={state} />}
          </div>

          <AiDisclaimer />
          <SiteFooter />
        </div>
      </div>

      <MobileNav activeTab={shownTab} setActiveTab={selectTab} disabledTabs={disabledTabs} />
    </div>
  );
}

export default App;
