import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../api';
import type { StatsResponse } from '../types';

function pct(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

export function InsightsView() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.stats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load model report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  if (loading) {
    return (
      <>
        <div className="desk-header">
          <div>
            <p className="desk-kicker">Section 03 · Evaluation</p>
            <h1 id="main-heading" className="desk-title" tabIndex={-1}>
              Model Report
            </h1>
          </div>
        </div>
        <div className="sheet empty-pane">
          <span className="spinner" aria-hidden="true" />
          <p>Loading metrics from backend...</p>
        </div>
      </>
    );
  }

  if (error || !stats) {
    return (
      <>
        <div className="desk-header">
          <div>
            <p className="desk-kicker">Section 03 · Evaluation</p>
            <h1 id="main-heading" className="desk-title" tabIndex={-1}>
              Model Report
            </h1>
          </div>
        </div>
        <div className="notice-strip notice-strip--error" role="alert">
          <div className="notice-body">
            <p>{error ?? 'No evaluation data returned.'}</p>
          </div>
          <button type="button" className="btn btn--sm" onClick={() => void loadStats()}>
            Retry
          </button>
        </div>
      </>
    );
  }

  const [[tp, fn], [fp, tn]] = stats.confusion_matrix.matrix;
  const maxSpamWeight = Math.max(...stats.top_features.spam.map((f) => f.weight), 0.1);
  const maxHamWeight = Math.max(...stats.top_features.ham.map((f) => f.weight), 0.1);
  const totalDataset = Math.max(stats.dataset.total_emails, 1);
  const spamShare = (stats.dataset.spam_count / totalDataset) * 100;
  const hamShare = (stats.dataset.ham_count / totalDataset) * 100;

  return (
    <>
      <div className="desk-header">
        <div>
          <p className="desk-kicker">Section 03 · Evaluation</p>
          <h1 id="main-heading" className="desk-title" tabIndex={-1}>
            Model Report
          </h1>
          <p className="desk-lead">
            Holdout diagnostics computed directly from on the stratified 20% test split.
          </p>
        </div>

        <button type="button" className="btn" onClick={() => void loadStats()}>
          <RefreshCw size={14} aria-hidden="true" />
          Recompute
        </button>
      </div>

      <div className="stat-strip">
        <div className="stat-cell">
          <span className="stat-label">Accuracy</span>
          <span className="stat-num">{pct(stats.metrics.accuracy)}</span>
          <span className="stat-sub">{stats.dataset.test_size} test emails</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Spam precision</span>
          <span className="stat-num stat-num--spam">{pct(stats.metrics.spam.precision)}</span>
          <span className="stat-sub">Recall {pct(stats.metrics.spam.recall)}</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Vocabulary</span>
          <span className="stat-num">{stats.model.vocab_size}</span>
          <span className="stat-sub">
            N-grams ({stats.model.ngram_range[0]}, {stats.model.ngram_range[1]})
          </span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Corpus rows</span>
          <span className="stat-num">{stats.dataset.total_emails}</span>
          <span className="stat-sub">{stats.dataset.unique_emails} unique templates</span>
        </div>
      </div>

      {stats.dataset.unique_emails < stats.dataset.total_emails * 0.25 && (
        <div className="notice-strip notice-strip--info" role="note">
          <div className="notice-body">
            <p>
              <strong>Caveat on {pct(stats.metrics.accuracy)} accuracy:</strong> All{' '}
              {stats.dataset.total_emails} rows come from {stats.dataset.unique_emails} unique
              message templates, so the train/test split shares exact wording. Expect lower
              confidence on unseen real-world mail until trained on a wider corpus.
            </p>
          </div>
        </div>
      )}

      <div className="report-grid">
        <section className="sheet sheet-pad" aria-labelledby="cm-title">
          <div className="sheet-head">
            <h2 className="sheet-title" id="cm-title">
              Confusion Matrix
            </h2>
            <span className="sheet-meta">Actual (rows) × Predicted (cols)</span>
          </div>

          <div
            className="cm-grid"
            role="table"
            aria-label="Confusion matrix on stratified 20% test split"
          >
            <div className="cm-head" role="presentation">
              ↓ Actual / Pred →
            </div>
            <div className="cm-head" role="columnheader">
              Spam
            </div>
            <div className="cm-head" role="columnheader">
              Ham
            </div>

            <div className="cm-head" role="rowheader">
              Spam
            </div>
            <div className="cm-cell cm-cell--diag" role="cell">
              <strong>{tp}</strong>
              <span>True Pos</span>
            </div>
            <div className={`cm-cell ${fn > 0 ? 'cm-cell--err' : 'cm-cell--empty'}`} role="cell">
              <strong>{fn}</strong>
              <span>False Neg</span>
            </div>

            <div className="cm-head" role="rowheader">
              Ham
            </div>
            <div className={`cm-cell ${fp > 0 ? 'cm-cell--err' : 'cm-cell--empty'}`} role="cell">
              <strong>{fp}</strong>
              <span>False Pos</span>
            </div>
            <div className="cm-cell cm-cell--diag" role="cell">
              <strong>{tn}</strong>
              <span>True Neg</span>
            </div>
          </div>
        </section>

        <section className="sheet sheet-pad" aria-labelledby="report-title">
          <div className="sheet-head">
            <h2 className="sheet-title" id="report-title">
              Classification Metrics
            </h2>
            <span className="sheet-meta">n = {stats.dataset.test_size}</span>
          </div>

          <div
            className="table-wrapper"
            style={{ border: '1px solid var(--rule)' }}
            tabIndex={0}
            role="region"
            aria-labelledby="report-caption"
          >
            <table className="ledger-table">
              <caption id="report-caption" className="visually-hidden">
                Precision, recall, F1 score, and support by class
              </caption>
              <thead>
                <tr>
                  <th scope="col">Class</th>
                  <th scope="col">Prec.</th>
                  <th scope="col">Recall</th>
                  <th scope="col">F1</th>
                  <th scope="col">Support</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">
                    <span className="tag tag--spam">Spam</span>
                  </th>
                  <td data-label="Prec." className="cell-mono">
                    {pct(stats.metrics.spam.precision)}
                  </td>
                  <td data-label="Recall" className="cell-mono">
                    {pct(stats.metrics.spam.recall)}
                  </td>
                  <td data-label="F1" className="cell-mono">
                    {pct(stats.metrics.spam.f1)}
                  </td>
                  <td data-label="Support" className="cell-mono">
                    {stats.metrics.spam.support}
                  </td>
                </tr>
                <tr>
                  <th scope="row">
                    <span className="tag tag--ham">Ham</span>
                  </th>
                  <td data-label="Prec." className="cell-mono">
                    {pct(stats.metrics.ham.precision)}
                  </td>
                  <td data-label="Recall" className="cell-mono">
                    {pct(stats.metrics.ham.recall)}
                  </td>
                  <td data-label="F1" className="cell-mono">
                    {pct(stats.metrics.ham.f1)}
                  </td>
                  <td data-label="Support" className="cell-mono">
                    {stats.metrics.ham.support}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginBlockStart: '1.25rem' }}>
            <p className="micro-heading">Corpus balance</p>
            <div className="meter-group" style={{ marginBlockEnd: 0 }}>
              <div>
                <div className="meter-label-row">
                  <span>Spam ({stats.dataset.spam_count})</span>
                  <span>{spamShare.toFixed(1)}%</span>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill meter-fill--spam"
                    style={{ inlineSize: `${spamShare}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="meter-label-row">
                  <span>Ham ({stats.dataset.ham_count})</span>
                  <span>{hamShare.toFixed(1)}%</span>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill meter-fill--ham"
                    style={{ inlineSize: `${hamShare}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="report-grid">
        <section className="sheet sheet-pad" aria-labelledby="top-spam-title">
          <div className="sheet-head">
            <h2 className="sheet-title" id="top-spam-title">
              Strongest spam terms
            </h2>
            <span className="sheet-meta">log P(w|spam) − log P(w|ham)</span>
          </div>
          <ul className="rank-list">
            {stats.top_features.spam.map((feat) => (
              <li key={feat.term} className="rank-row">
                <span className="rank-term" title={feat.term}>
                  {feat.term}
                </span>
                <div className="meter-track">
                  <div
                    className="meter-fill meter-fill--spam"
                    style={{ inlineSize: `${Math.max(4, (feat.weight / maxSpamWeight) * 100)}%` }}
                  />
                </div>
                <span className="rank-score">+{feat.weight.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="sheet sheet-pad" aria-labelledby="top-ham-title">
          <div className="sheet-head">
            <h2 className="sheet-title" id="top-ham-title">
              Strongest ham terms
            </h2>
            <span className="sheet-meta">log P(w|ham) − log P(w|spam)</span>
          </div>
          <ul className="rank-list">
            {stats.top_features.ham.map((feat) => (
              <li key={feat.term} className="rank-row">
                <span className="rank-term" title={feat.term}>
                  {feat.term}
                </span>
                <div className="meter-track">
                  <div
                    className="meter-fill meter-fill--ham"
                    style={{ inlineSize: `${Math.max(4, (feat.weight / maxHamWeight) * 100)}%` }}
                  />
                </div>
                <span className="rank-score">+{feat.weight.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="sheet sheet-pad" aria-labelledby="spec-title">
        <div className="sheet-head">
          <h2 className="sheet-title" id="spec-title">
            Pipeline Specification
          </h2>
          <span className="sheet-meta">Loaded artifacts</span>
        </div>
        <dl className="spec-grid">
          <div className="spec-cell">
            <dt>Estimator</dt>
            <dd>{stats.model.algorithm}</dd>
          </div>
          <div className="spec-cell">
            <dt>Smoothing alpha</dt>
            <dd>{stats.model.alpha}</dd>
          </div>
          <div className="spec-cell">
            <dt>Vectorizer</dt>
            <dd>{stats.model.vectorizer}</dd>
          </div>
          <div className="spec-cell">
            <dt>N-gram range</dt>
            <dd>
              ({stats.model.ngram_range[0]}, {stats.model.ngram_range[1]})
            </dd>
          </div>
          <div className="spec-cell">
            <dt>Tokenizer</dt>
            <dd>en_core_web_sm</dd>
          </div>
          <div className="spec-cell">
            <dt>Quarantine CSV</dt>
            <dd>{stats.quarantine.total} rows</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
