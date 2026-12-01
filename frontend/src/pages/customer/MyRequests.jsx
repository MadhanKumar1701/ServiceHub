import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiMessage } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import { formatBudget, formatDate, formatTime } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'OPEN', label: 'Open' },
  { id: 'QUOTES', label: 'Quotations' },
  { id: 'BOOKED', label: 'Booked' },
  { id: 'CLOSED', label: 'Closed' },
];

export default function MyRequests() {
  const { data, loading, error, reload } = useApi(() => api.get('/requests/my').then((r) => r.data), []);
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const toast = useToast();

  const requests = data || [];
  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return requests.filter((request) => {
      const statusMatch =
        filter === 'ALL' ||
        (filter === 'OPEN' && request.status === 'OPEN') ||
        (filter === 'QUOTES' && request.status === 'QUOTATIONS_RECEIVED') ||
        (filter === 'BOOKED' && ['QUOTATION_SELECTED', 'BOOKED'].includes(request.status)) ||
        (filter === 'CLOSED' && ['CANCELLED', 'COMPLETED'].includes(request.status));
      const textMatch = !text ||
        request.title.toLowerCase().includes(text) ||
        request.categoryName.toLowerCase().includes(text) ||
        request.city.toLowerCase().includes(text);
      return statusMatch && textMatch;
    });
  }, [requests, filter, query]);

  const cancelRequest = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.put(`/requests/${cancelTarget.id}/cancel`);
      toast.success('Request cancelled. Pending quotations were closed.');
      setCancelTarget(null);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Could not cancel the request.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">My requests</h1>
          <p className="page-sub">Track requests, compare quotations and manage what is open.</p>
        </div>
        <div className="page-actions">
          <Link to="/customer/requests/new" className="btn btn-primary">
            <i className="bi bi-plus-lg" /> New request
          </Link>
        </div>
      </div>

      <div className="filter-bar">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tab ${filter === item.id ? 'active' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="search-inline">
          <i className="bi bi-search" />
          <input placeholder="Search title, category or city" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {loading ? (
        <Loader label="Loading your requests…" />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-file-earmark-text"
            title={requests.length ? 'No requests match this filter' : 'You have not posted a request yet'}
            message={
              requests.length
                ? 'Try a different filter or search term.'
                : 'Describe a job, choose a location, and matching workers will send quotations.'
            }
            action={!requests.length ? <Link to="/customer/requests/new" className="btn btn-primary btn-sm">Create a request</Link> : null}
          />
        </div>
      ) : (
        <div className="grid grid-2">
          {visible.map((request) => (
            <article className="card card-pad" key={request.id}>
              <div className="flex-between">
                <div>
                  <div className="muted small">{request.categoryName} · {request.city}</div>
                  <h3 style={{ margin: '4px 0 6px' }}>{request.title}</h3>
                </div>
                <StatusBadge status={request.status} />
              </div>
              <p className="muted small" style={{ minHeight: '2.6em' }}>{request.description}</p>
              <div className="quote-points">
                <span><i className="bi bi-calendar" /> {formatDate(request.preferredDate)}</span>
                <span><i className="bi bi-clock" /> {formatTime(request.preferredTime)}</span>
                <span><i className="bi bi-hourglass" /> {request.durationHours}h</span>
                <span><i className="bi bi-wallet2" /> {formatBudget(request.budget)}</span>
              </div>
              <div className="flex-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <div className="small muted">
                  {request.recipientCount} recipient{request.recipientCount === 1 ? '' : 's'} ·{' '}
                  {request.quotationCount} quotation{request.quotationCount === 1 ? '' : 's'}
                </div>
                <div className="flex">
                  {['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.status) ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCancelTarget(request)}>
                      Cancel
                    </button>
                  ) : null}
                  <Link to={`/customer/requests/${request.id}`} className="btn btn-outline btn-sm">
                    {request.quotationCount > 0 ? 'Compare quotes' : 'View request'}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {cancelTarget ? (
        <Modal
          title="Cancel this request?"
          onClose={() => setCancelTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>Keep request</button>
              <button type="button" className="btn btn-danger" onClick={cancelRequest} disabled={cancelling}>
                {cancelling ? 'Cancelling…' : 'Cancel request'}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            <strong>{cancelTarget.title}</strong> will be closed and any pending quotations will be
            withdrawn. This cannot be undone.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
