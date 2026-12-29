import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArchiveRestore,
  Download,
  Eye,
  Inbox,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { QuarantineCounts, QuarantineItem, QuarantineStatus } from '../types';

interface QuarantineViewProps {
  counts: QuarantineCounts;
  refreshKey: number;
  onCountsChange: (counts: QuarantineCounts) => void;
  onNotify: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '—';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export function QuarantineView({
  counts,
  refreshKey,
  onCountsChange,
  onNotify,
}: QuarantineViewProps) {
  const [items, setItems] = useState<QuarantineItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<QuarantineStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<QuarantineItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<QuarantineItem | null>(null);

  const inspectDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const loadQuarantine = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listQuarantine('all');
      setItems(response.items);
      onCountsChange(response.counts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quarantined emails.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQuarantine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.email_text.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.timestamp.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQuery]);

  const openInspect = (item: QuarantineItem) => {
    setSelectedItem(item);
    inspectDialogRef.current?.showModal();
  };

  const openDeleteConfirm = (item: QuarantineItem) => {
    setPendingDelete(item);
    deleteDialogRef.current?.showModal();
  };

  const handleRelease = async (item: QuarantineItem) => {
    setBusyId(item.id);
    try {
      await api.releaseEmail(item.id);
      await loadQuarantine();
      if (selectedItem?.id === item.id) {
        setSelectedItem({ ...item, status: 'released' });
      }
      onNotify(`Released #${item.id} to inbox.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to release email.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (item: QuarantineItem) => {
    setBusyId(item.id);
    try {
      await api.restoreEmail(item.id);
      await loadQuarantine();
      if (selectedItem?.id === item.id) {
        setSelectedItem({ ...item, status: 'quarantined' });
      }
      onNotify(`Returned #${item.id} to quarantine.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to restore email.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    deleteDialogRef.current?.close();
    setPendingDelete(null);
    setBusyId(target.id);
    try {
      await api.deleteEmail(target.id);
      await loadQuarantine();
      if (selectedItem?.id === target.id) {
        inspectDialogRef.current?.close();
        setSelectedItem(null);
      }
      onNotify(`Deleted #${target.id}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete email.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const header = 'id,timestamp,label,status,confidence,email_text';
    const rows = filteredItems.map((item) =>
      [
        escapeCsvCell(item.id),
        escapeCsvCell(item.timestamp),
        escapeCsvCell(item.label),
        escapeCsvCell(item.status),
        item.confidence === null ? '' : item.confidence.toFixed(4),
        escapeCsvCell(item.email_text),
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'quarantine-export.csv';
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredItems.length} rows.`, 'success');
  };

  return (
    <>
      <div className="desk-header">
        <div>
          <p className="desk-kicker">Section 02 · Hold Queue</p>
          <h1 id="main-heading" className="desk-title" tabIndex={-1}>
            Quarantine Ledger
          </h1>
          <p className="desk-lead">
            Suspicious messages held out of the inbox. Releasing a false positive is reversible and
            keeps the record in quarantine
          </p>
        </div>

        <div className="btn-group">
          <button
            type="button"
            className="btn"
            onClick={handleExportCsv}
            disabled={filteredItems.length === 0}
          >
            <Download size={14} aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void loadQuarantine()}
            disabled={loading}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <div className="stat-strip" aria-label="Quarantine summary">
        <div className="stat-cell">
          <span className="stat-label">Total logged</span>
          <span className="stat-num">{counts.total}</span>
          <span className="stat-sub">All records in CSV store</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Held in queue</span>
          <span className="stat-num stat-num--hold">{counts.quarantined}</span>
          <span className="stat-sub">Pending human review</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Released</span>
          <span className="stat-num stat-num--ham">{counts.released}</span>
          <span className="stat-sub">Returned to inbox</span>
        </div>
      </div>

      <section className="sheet" aria-labelledby="quarantine-list-title">
        <h2 id="quarantine-list-title" className="visually-hidden">
          Quarantined messages
        </h2>

        <search className="toolbar" aria-label="Filter quarantined emails">
          <div className="search-wrap">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <label htmlFor="quarantine-search" className="visually-hidden">
              Search quarantined emails
            </label>
            <input
              id="quarantine-search"
              type="search"
              className="input"
              placeholder="Filter by text, ID, or timestamp..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-group" role="group" aria-label="Status filter">
            {(
              [
                { value: 'all', label: 'All', count: counts.total },
                { value: 'quarantined', label: 'Quarantined', count: counts.quarantined },
                { value: 'released', label: 'Released', count: counts.released },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="filter-tab"
                aria-pressed={statusFilter === opt.value}
                onClick={() => setStatusFilter(opt.value)}
              >
                <span>{opt.label}</span>
                <span className="filter-num">{opt.count}</span>
              </button>
            ))}
          </div>
        </search>

        {error ? (
          <div className="sheet-pad">
            <div className="notice-strip notice-strip--error" role="alert">
              <div className="notice-body">
                <p>{error}</p>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => void loadQuarantine()}>
                Retry
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="empty-pane">
            <span className="spinner" aria-hidden="true" />
            <p>Reading quarantine CSV...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-pane">
            <h3>{items.length === 0 ? 'Queue is empty' : 'No matching records'}</h3>
            <p>
              {items.length === 0
                ? 'Emails flagged as spam by the scanner are recorded here for triage.'
                : 'Clear the search field or switch the status filter back to All.'}
            </p>
          </div>
        ) : (
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby="quarantine-caption"
          >
            <table className="ledger-table">
              <caption id="quarantine-caption">
                Showing {filteredItems.length} of {items.length} records
              </caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Message</th>
                  <th scope="col">Status</th>
                  <th scope="col">Conf.</th>
                  <th scope="col">Captured</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td data-label="ID" className="cell-mono">
                      #{item.id}
                    </td>
                    <th scope="row" className="cell-preview">
                      {item.email_text}
                    </th>
                    <td data-label="Status">
                      <span className={`tag tag--${item.status}`}>{item.status}</span>
                    </td>
                    <td data-label="Conf." className="cell-mono">
                      {item.confidence !== null ? `${(item.confidence * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td data-label="Captured" className="cell-mono">
                      {formatTimestamp(item.timestamp)}
                    </td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => openInspect(item)}
                          aria-label={`Inspect record ${item.id}`}
                        >
                          <Eye size={13} aria-hidden="true" />
                          View
                        </button>
                        {item.status === 'quarantined' ? (
                          <button
                            type="button"
                            className="btn btn--sm btn--ham"
                            onClick={() => void handleRelease(item)}
                            disabled={busyId === item.id}
                            aria-label={`Release record ${item.id}`}
                          >
                            <Inbox size={13} aria-hidden="true" />
                            Release
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn--sm"
                            onClick={() => void handleRestore(item)}
                            disabled={busyId === item.id}
                            aria-label={`Restore record ${item.id}`}
                          >
                            <ArchiveRestore size={13} aria-hidden="true" />
                            Hold
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          onClick={() => openDeleteConfirm(item)}
                          disabled={busyId === item.id}
                          aria-label={`Delete record ${item.id}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <dialog
        ref={inspectDialogRef}
        className="dialog"
        aria-labelledby="inspect-dialog-title"
        onCancel={() => setSelectedItem(null)}
      >
        <div className="dialog-head">
          <h2 id="inspect-dialog-title">Record Detail</h2>
          <button
            type="button"
            className="btn btn--icon"
            onClick={() => {
              inspectDialogRef.current?.close();
              setSelectedItem(null);
            }}
            aria-label="Close record detail"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {selectedItem && (
          <>
            <div className="dialog-body">
              <dl className="dialog-meta">
                <div>
                  <dt>ID</dt>
                  <dd className="mono">#{selectedItem.id}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <span className={`tag tag--${selectedItem.status}`}>
                      {selectedItem.status}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Confidence</dt>
                  <dd className="mono">
                    {selectedItem.confidence !== null
                      ? `${(selectedItem.confidence * 100).toFixed(1)}%`
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt>Captured</dt>
                  <dd className="mono">{formatTimestamp(selectedItem.timestamp)}</dd>
                </div>
              </dl>

              <div>
                <p className="micro-heading">Message text</p>
                <p className="dialog-quote">{selectedItem.email_text}</p>
              </div>
            </div>

            <div className="dialog-foot">
              {selectedItem.status === 'quarantined' ? (
                <button
                  type="button"
                  className="btn btn--ham"
                  onClick={() => void handleRelease(selectedItem)}
                  disabled={busyId === selectedItem.id}
                >
                  <Inbox size={14} aria-hidden="true" />
                  Release to inbox
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleRestore(selectedItem)}
                  disabled={busyId === selectedItem.id}
                >
                  <ArchiveRestore size={14} aria-hidden="true" />
                  Return to quarantine
                </button>
              )}
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => openDeleteConfirm(selectedItem)}
              >
                <Trash2 size={14} aria-hidden="true" />
                Delete
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  inspectDialogRef.current?.close();
                  setSelectedItem(null);
                }}
              >
                Close
              </button>
            </div>
          </>
        )}
      </dialog>

      <dialog
        ref={deleteDialogRef}
        className="dialog"
        aria-labelledby="delete-dialog-title"
        onCancel={() => setPendingDelete(null)}
      >
        <div className="dialog-head">
          <h2 id="delete-dialog-title">Delete record #{pendingDelete?.id}?</h2>
          <button
            type="button"
            className="btn btn--icon"
            onClick={() => {
              deleteDialogRef.current?.close();
              setPendingDelete(null);
            }}
            aria-label="Cancel delete"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="dialog-body">
          <p style={{ margin: 0 }}>
            This removes row <code>#{pendingDelete?.id}</code> from{' '}
            <code>data/quarantine/quarantine.csv</code> permanently. Use <strong>Release</strong>{' '}
            instead if you want to keep the record for review history.
          </p>
        </div>
        <div className="dialog-foot">
          <button
            type="button"
            className="btn"
            onClick={() => {
              deleteDialogRef.current?.close();
              setPendingDelete(null);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void handleConfirmDelete()}
          >
            <Trash2 size={14} aria-hidden="true" />
            Delete permanently
          </button>
        </div>
      </dialog>
    </>
  );
}
