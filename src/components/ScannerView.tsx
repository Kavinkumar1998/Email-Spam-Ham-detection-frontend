import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, RotateCcw, Send } from 'lucide-react';
import { api } from '../api';
import type { BatchPredictResponse, PredictResponse } from '../types';

interface ScanHistoryEntry {
  id: string;
  emailText: string;
  result: PredictResponse;
  timestamp: string;
}

interface ScannerViewProps {
  backendOnline: boolean;
  onQuarantineChanged: () => void;
  onOpenQuarantine: () => void;
  onNotify: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

const SAMPLE_EMAILS: Array<{ label: string; kind: 'spam' | 'ham'; text: string }> = [
  {
    label: 'Lottery scam',
    kind: 'spam',
    text: 'Congratulations! You have won a free lottery prize of $5,000. Click here to claim your cash reward now!',
  },
  {
    label: 'Account phishing',
    kind: 'spam',
    text: 'Urgent! Your account has been suspended. Verify your details immediately to avoid permanent closure.',
  },
  {
    label: 'Discount promo',
    kind: 'spam',
    text: 'Limited offer!!! Buy now and get 50% discount on all items. Act fast for a free gift card.',
  },
  {
    label: 'Meeting agenda',
    kind: 'ham',
    text: 'Hi team, please find the meeting agenda attached. Let me know if you want to add any topics.',
  },
  {
    label: 'Project update',
    kind: 'ham',
    text: 'Here is the project update you asked for. We are on track for tomorrow’s review call.',
  },
  {
    label: 'Schedule change',
    kind: 'ham',
    text: 'Can we reschedule our meeting to tomorrow afternoon? Thank you for your flexibility.',
  },
];

const DEFAULT_BATCH_SAMPLE = [
  'Win cash prizes instantly by replying to this email!',
  'Hi, please find the meeting agenda attached.',
  'Urgent! Your account has been suspended. Verify immediately.',
  'Can we reschedule our meeting to tomorrow?',
].join('\n');

function fmtPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function ScannerView({
  backendOnline,
  onQuarantineChanged,
  onOpenQuarantine,
  onNotify,
}: ScannerViewProps) {
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [emailText, setEmailText] = useState('');
  const [touched, setTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);

  const [batchText, setBatchText] = useState('');
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchPredictResponse | null>(null);

  const singleInputRef = useRef<HTMLTextAreaElement>(null);
  const batchInputRef = useRef<HTMLTextAreaElement>(null);

  const validateSingle = (value: string): string | null =>
    value.trim() ? null : 'Paste email content before running the classifier.';

  const handleSingleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    const err = validateSingle(emailText);
    if (err) {
      setFormError(err);
      singleInputRef.current?.focus();
      return;
    }

    setFormError(null);
    setIsAnalyzing(true);
    try {
      const response = await api.predict(emailText.trim());
      setResult(response);
      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          emailText: emailText.trim(),
          result: response,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        },
        ...prev.slice(0, 5),
      ]);

      if (response.quarantined) {
        onQuarantineChanged();
        onNotify('Flagged as spam and written to quarantine.', 'info');
      } else {
        onNotify('Cleared as legitimate mail (ham).', 'success');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Classification failed.';
      setFormError(message);
      onNotify(message, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleBatchSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const lines = batchText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBatchError('Paste at least one email line to scan.');
      batchInputRef.current?.focus();
      return;
    }
    if (lines.length > 50) {
      setBatchError('Maximum 50 emails per batch.');
      batchInputRef.current?.focus();
      return;
    }

    setBatchError(null);
    setBatchLoading(true);
    try {
      const response = await api.predictBatch(lines);
      setBatchResult(response);
      if (response.spam_count > 0) {
        onQuarantineChanged();
      }
      onNotify(
        `Batch complete: ${response.spam_count} spam, ${response.ham_count} ham.`,
        'success'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Batch scan failed.';
      setBatchError(message);
      onNotify(message, 'error');
    } finally {
      setBatchLoading(false);
    }
  };

  const applySample = (text: string) => {
    setEmailText(text);
    setFormError(null);
    setTouched(false);
    singleInputRef.current?.focus();
  };

  return (
    <>
      <div className="desk-header">
        <div>
          <p className="desk-kicker">Section 01 · Live Classification</p>
          <h1 id="main-heading" className="desk-title" tabIndex={-1}>
            Email Scanner
          </h1>
          <p className="desk-lead">
            Paste a message to run it through your spaCy cleaner and Naive Bayes model. Spam is
            logged automatically to the quarantine CSV.
          </p>
        </div>

        <div className="mode-tabs" role="group" aria-label="Scanner mode">
          <button
            type="button"
            className="mode-tab"
            aria-pressed={mode === 'single'}
            onClick={() => setMode('single')}
          >
            Single
          </button>
          <button
            type="button"
            className="mode-tab"
            aria-pressed={mode === 'batch'}
            onClick={() => setMode('batch')}
          >
            Batch
          </button>
        </div>
      </div>

      {mode === 'single' ? (
        <>
          <div className="desk-split">
            <section className="desk-pane" aria-labelledby="composer-title">
              <div className="sheet-head">
                <h2 className="sheet-title" id="composer-title">
                  Message Input
                </h2>
                <span className="sheet-meta">POST /predict</span>
              </div>

              <form onSubmit={handleSingleSubmit} noValidate aria-labelledby="composer-title">
                <div className="field">
                  <label className="field-label" htmlFor="email-text-input">
                    Email text <span aria-hidden="true">*</span>
                  </label>
                  <p className="field-hint" id="email-text-hint">
                    Subject line, body, or raw copy. URLs and punctuation are stripped prior to
                    lemmatization.
                  </p>
                  <textarea
                    ref={singleInputRef}
                    id="email-text-input"
                    name="text"
                    className="textarea"
                    value={emailText}
                    onChange={(e) => {
                      setEmailText(e.target.value);
                      if (formError && e.target.value.trim()) {
                        setFormError(null);
                      }
                    }}
                    onBlur={() => {
                      if (touched) setFormError(validateSingle(emailText));
                    }}
                    placeholder="Paste an email message here..."
                    aria-describedby={
                      formError ? 'email-text-hint email-text-error' : 'email-text-hint'
                    }
                    aria-invalid={formError ? true : undefined}
                    required
                    maxLength={20000}
                  />
                  {formError && (
                    <p className="field-error" id="email-text-error" role="alert">
                      <AlertCircle size={15} aria-hidden="true" />
                      <span>{formError}</span>
                    </p>
                  )}
                </div>

                <div className="compose-footer">
                  <span className="counter">
                    {emailText.length.toLocaleString()} / 20,000 chars
                  </span>

                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setEmailText('');
                        setFormError(null);
                        setTouched(false);
                        singleInputRef.current?.focus();
                      }}
                      disabled={!emailText && !result}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      Clear
                    </button>
                    <button type="submit" className="btn btn--primary" disabled={isAnalyzing}>
                      {isAnalyzing ? (
                        <>
                          <span className="spinner" aria-hidden="true" />
                          Classifying...
                        </>
                      ) : (
                        <>
                          <Send size={14} aria-hidden="true" />
                          Classify Email
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>

              <div className="samples-section">
                <p className="samples-heading">Load example message</p>
                <ul className="sample-list">
                  {SAMPLE_EMAILS.map((sample) => (
                    <li key={sample.label}>
                      <button
                        type="button"
                        className="sample-link"
                        onClick={() => applySample(sample.text)}
                      >
                        <span className={`sample-tag sample-tag--${sample.kind}`}>
                          [{sample.kind}]
                        </span>
                        <span>{sample.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="desk-pane desk-pane--aside" aria-labelledby="result-title">
              <div className="sheet-head">
                <h2 className="sheet-title" id="result-title">
                  Inspection Readout
                </h2>
                <span className="sheet-meta">
                  {result ? `${result.token_count} lemmas` : 'idle'}
                </span>
              </div>

              <div aria-live="polite" aria-atomic="true">
                {!result ? (
                  <div className="empty-pane">
                    <h3>No message scanned yet</h3>
                    <p>
                      {backendOnline
                        ? 'Submit a message on the left to inspect its verdict stamp, class probabilities, and contributing n-grams.'
                        : 'Start the FastAPI backend first, then classify a message.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className={`verdict-stamp-card verdict-stamp-card--${result.label}`}>
                      <div className="verdict-row">
                        <div>
                          <p className="verdict-kicker">Classifier verdict</p>
                          <h3 className="verdict-headline">
                            {result.label === 'spam' ? 'SPAM' : 'HAM'}
                          </h3>
                          <p className="verdict-detail">
                            {result.label === 'spam'
                              ? 'Held out of inbox as suspicious mail.'
                              : 'Cleared for regular inbox delivery.'}
                          </p>
                        </div>

                        <div className="verdict-score">
                          <strong>{fmtPct(result.confidence)}</strong>
                          <span>Confidence</span>
                        </div>
                      </div>

                      {result.quarantined && (
                        <div className="verdict-action-row">
                          <span className="mono">
                            LOG #{result.quarantine_id ?? 'saved'}
                          </span>
                          <button
                            type="button"
                            className="btn btn--sm"
                            onClick={onOpenQuarantine}
                          >
                            Open Quarantine
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="meter-group">
                      <div>
                        <div className="meter-label-row">
                          <span>P(spam)</span>
                          <span>{fmtPct(result.probabilities.spam ?? 0)}</span>
                        </div>
                        <div
                          className="meter-track"
                          role="img"
                          aria-label={`Spam probability ${fmtPct(result.probabilities.spam ?? 0)}`}
                        >
                          <div
                            className="meter-fill meter-fill--spam"
                            style={{
                              inlineSize: `${Math.max(0, Math.min(100, (result.probabilities.spam ?? 0) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="meter-label-row">
                          <span>P(ham)</span>
                          <span>{fmtPct(result.probabilities.ham ?? 0)}</span>
                        </div>
                        <div
                          className="meter-track"
                          role="img"
                          aria-label={`Ham probability ${fmtPct(result.probabilities.ham ?? 0)}`}
                        >
                          <div
                            className="meter-fill meter-fill--ham"
                            style={{
                              inlineSize: `${Math.max(0, Math.min(100, (result.probabilities.ham ?? 0) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <p className="micro-heading">Normalized tokens (spaCy)</p>
                    <div className="token-box">
                      {result.cleaned_text || '(empty after stop-word & punctuation removal)'}
                    </div>

                    <p className="micro-heading">Matched vocabulary weights</p>
                    {result.matched_features.length > 0 ? (
                      <ul className="signal-list" aria-label="Matched vocabulary weights">
                        {result.matched_features.map((feat) => (
                          <li key={feat.term} className="signal-row">
                            <span>{feat.term}</span>
                            <span className={`signal-weight--${feat.direction}`}>
                              {feat.impact >= 0 ? '+' : ''}
                              {feat.impact.toFixed(2)} {feat.direction}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="field-hint">
                        Zero tokens matched the trained vocabulary. Decision falls back to class
                        priors.
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>

          {history.length > 0 && (
            <section className="sheet sheet-pad" aria-labelledby="history-title">
              <div className="sheet-head">
                <h2 className="sheet-title" id="history-title">
                  Session Log
                </h2>
                <span className="sheet-meta">{history.length} recent</span>
              </div>
              <ul className="log-list">
                {history.map((item) => (
                  <li key={item.id} className="log-item">
                    <div className="log-item-main">
                      <p className="log-item-text">{item.emailText}</p>
                      <p className="log-item-time">
                        {item.timestamp} · {fmtPct(item.result.confidence)} confidence
                      </p>
                    </div>
                    <button
                      type="button"
                      className={`tag tag--${item.result.label}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setEmailText(item.emailText);
                        setResult(item.result);
                      }}
                    >
                      {item.result.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <section className="sheet sheet-pad" aria-labelledby="batch-title">
          <div className="sheet-head">
            <div>
              <h2 className="sheet-title" id="batch-title">
                Batch Triage
              </h2>
              <p className="field-hint">
                One email per line, up to 50 messages. Calls <code>POST /predict/batch</code>.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setBatchText(DEFAULT_BATCH_SAMPLE);
                setBatchError(null);
              }}
            >
              Insert 4 examples
            </button>
          </div>

          <form onSubmit={handleBatchSubmit} noValidate aria-labelledby="batch-title">
            <div className="field">
              <label className="field-label" htmlFor="batch-text-input">
                Emails (newline separated) <span aria-hidden="true">*</span>
              </label>
              <textarea
                ref={batchInputRef}
                id="batch-text-input"
                name="batchEmails"
                className="textarea"
                value={batchText}
                onChange={(e) => {
                  setBatchText(e.target.value);
                  if (batchError) setBatchError(null);
                }}
                placeholder={'Win cash prizes instantly!\nCan we reschedule our meeting to tomorrow?'}
                aria-invalid={batchError ? true : undefined}
                aria-describedby={batchError ? 'batch-error' : undefined}
                required
              />
              {batchError && (
                <p className="field-error" id="batch-error" role="alert">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{batchError}</span>
                </p>
              )}
            </div>

            <div className="compose-footer">
              <span className="counter">
                {batchText.split(/\r?\n/).filter((l) => l.trim()).length} / 50 lines
              </span>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setBatchText('');
                    setBatchResult(null);
                    setBatchError(null);
                  }}
                >
                  Clear
                </button>
                <button type="submit" className="btn btn--primary" disabled={batchLoading}>
                  {batchLoading ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <Send size={14} aria-hidden="true" />
                      Run Batch
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {batchResult && (
            <div style={{ marginBlockStart: '1.5rem' }} aria-live="polite">
              <div className="stat-strip" style={{ marginBlockEnd: '1.25rem' }}>
                <div className="stat-cell">
                  <span className="stat-label">Scanned</span>
                  <span className="stat-num">{batchResult.count}</span>
                </div>
                <div className="stat-cell">
                  <span className="stat-label">Spam quarantined</span>
                  <span className="stat-num stat-num--spam">{batchResult.spam_count}</span>
                </div>
                <div className="stat-cell">
                  <span className="stat-label">Ham cleared</span>
                  <span className="stat-num stat-num--ham">{batchResult.ham_count}</span>
                </div>
              </div>

              <div
                className="table-wrapper"
                style={{ border: '1px solid var(--rule)' }}
                tabIndex={0}
                role="region"
                aria-labelledby="batch-table-caption"
              >
                <table className="ledger-table">
                  <caption id="batch-table-caption">
                    Batch output — {batchResult.count} messages
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Message</th>
                      <th scope="col">Verdict</th>
                      <th scope="col">Confidence</th>
                      <th scope="col">Normalized text</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResult.results.map((item, idx) => (
                      <tr key={`${idx}-${item.quarantine_id ?? item.label}`}>
                        <th scope="row" className="cell-preview">
                          {item.email_text}
                        </th>
                        <td data-label="Verdict">
                          <span className={`tag tag--${item.label}`}>{item.label}</span>
                        </td>
                        <td data-label="Confidence" className="cell-mono">
                          {fmtPct(item.confidence)}
                        </td>
                        <td data-label="Normalized text" className="cell-preview cell-mono">
                          {item.cleaned_text || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
}
