import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { api } from './api';
import { InsightsView } from './components/InsightsView';
import { QuarantineView } from './components/QuarantineView';
import { ScannerView } from './components/ScannerView';
import { ThemeToggle } from './components/ThemeToggle';
import type { AppView, QuarantineCounts } from './types';

interface ToastMessage {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'error';
}

const VIEW_TITLES: Record<AppView, string> = {
  scanner: 'Scanner — Postmark',
  quarantine: 'Quarantine — Postmark',
  insights: 'Model Report — Postmark',
};

export function App() {
  const [view, setView] = useState<AppView>('scanner');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [checkingHealth, setCheckingHealth] = useState<boolean>(true);
  const [modelName, setModelName] = useState<string>('MultinomialNB');
  const [counts, setCounts] = useState<QuarantineCounts>({
    total: 0,
    quarantined: 0,
    released: 0,
  });
  const [quarantineRefreshKey, setQuarantineRefreshKey] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, variant: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const checkBackend = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const [health, quarantine] = await Promise.all([
        api.health(),
        api.listQuarantine('all'),
      ]);
      setBackendOnline(health.status === 'ok');
      setModelName(health.model);
      setCounts(quarantine.counts);
    } catch {
      setBackendOnline(false);
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkBackend();
  }, [checkBackend]);

  useEffect(() => {
    document.title = VIEW_TITLES[view];
  }, [view]);

  const handleQuarantineChanged = useCallback(() => {
    setQuarantineRefreshKey((k) => k + 1);
    void api
      .listQuarantine('all')
      .then((res) => setCounts(res.counts))
      .catch(() => {
        // leave existing count in place on transient error
      });
  }, []);

  return (
    <div className="app-shell">
      <a href="#main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="masthead">
        <div className="masthead-inner">
          <div className="wordmark">
            <span className="stamp-mark" aria-hidden="true">
              PM
            </span>
            <span className="wordmark-name">Postmark</span>
            <span className="wordmark-sep" aria-hidden="true">
              /
            </span>
            <span className="wordmark-sub">Spam Filter</span>
          </div>

          <nav className="primary-nav" aria-label="Primary">
            <button
              type="button"
              className="nav-item"
              aria-current={view === 'scanner' ? 'page' : undefined}
              onClick={() => setView('scanner')}
            >
              <span className="nav-index" aria-hidden="true">
                01
              </span>
              <span>Scanner</span>
            </button>

            <button
              type="button"
              className="nav-item"
              aria-current={view === 'quarantine' ? 'page' : undefined}
              onClick={() => setView('quarantine')}
            >
              <span className="nav-index" aria-hidden="true">
                02
              </span>
              <span>Quarantine</span>
              {counts.quarantined > 0 && (
                <span className="nav-count" aria-label={`${counts.quarantined} held`}>
                  {counts.quarantined}
                </span>
              )}
            </button>

            <button
              type="button"
              className="nav-item"
              aria-current={view === 'insights' ? 'page' : undefined}
              onClick={() => setView('insights')}
            >
              <span className="nav-index" aria-hidden="true">
                03
              </span>
              <span>Model Report</span>
            </button>
          </nav>

          <div className="masthead-meta">
            <span
              className={`conn-status ${
                checkingHealth
                  ? ''
                  : backendOnline
                    ? 'conn-status--online'
                    : 'conn-status--offline'
              }`}
              title={`Active model: ${modelName}`}
            >
              <span className="conn-dot" aria-hidden="true" />
              {checkingHealth ? 'Checking' : backendOnline ? 'API live' : 'Offline'}
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="workspace">
        {!checkingHealth && !backendOnline && (
          <div className="notice-strip" role="alert">
            <div className="notice-body">
              <AlertTriangle size={16} aria-hidden="true" style={{ flex: 'none', marginBlockStart: '0.15rem' }} />
              <p>
                Backend not reachable at <code>127.0.0.1:8000</code>. Start FastAPI in{' '}
                <code>Email Spam Detection Backend</code> with{' '}
                <code>uvicorn src.api.app:app --reload</code>.
              </p>
            </div>
            <button type="button" className="btn btn--sm" onClick={() => void checkBackend()}>
              Retry
            </button>
          </div>
        )}

        {view === 'scanner' && (
          <ScannerView
            backendOnline={backendOnline}
            onQuarantineChanged={handleQuarantineChanged}
            onOpenQuarantine={() => setView('quarantine')}
            onNotify={notify}
          />
        )}

        {view === 'quarantine' && (
          <QuarantineView
            counts={counts}
            refreshKey={quarantineRefreshKey}
            onCountsChange={setCounts}
            onNotify={notify}
          />
        )}

        {view === 'insights' && <InsightsView />}
      </main>

      <footer className="colophon">
        <div className="colophon-inner">
          <span>POSTMARK · FASTAPI · SPACY · COUNTVECTORIZER </span>
          
        </div>
      </footer>

      <div className="toast-region" role="region" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.variant}`}>
            <span className="toast-msg">{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
