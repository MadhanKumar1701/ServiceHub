import { useMemo, useState } from 'react';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import { formatBudget, formatDate, formatTime } from '../../utils/format.js';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'OPEN', label: 'Open' },
  { id: 'QUOTES', label: 'Quotations' },
  { id: 'BOOKED', label: 'Booked' },
  { id: 'CLOSED', label: 'Closed' },
];

export default function AdminRequests() {
  const { data, loading, error } = useApi(() => api.get('/admin/requests').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);

  const requests = data || [];
  const visible = useMemo(() => {
    const text = search.trim().toLowerCase();
    return requests.filter((request) => {
      const match =
        tab === 'ALL' ||
        (tab === 'OPEN' && request.status === 'OPEN') ||
        (tab === 'QUOTES' && request.status === 'QUOTATIONS_RECEIVED') ||
        (tab === 'BOOKED' && ['QUOTATION_SELECTED', 'BOOKED'].includes(request.status)) ||
        (tab === 'CLOSED' && ['CANCELLED', 'COMPLETED'].includes(request.status));
      const textMatch = !text ||
        request.title.toLowerCase().includes(text) ||
        request.customerName.toLowerCase().includes(text) ||
        request.city.toLowerCase().includes(text) ||
        request.categoryName.toLowerCase().includes(text);
      return match && textMatch;
    });
  }, [requests, tab, search]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Requests</h1>
          <p className="page-sub">Every service request posted on the platform.</p>
        </div>
        <div className="search-inline">
          <i className="bi bi-search" />
          <input placeholder="Search requests" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
      </div>

      <div className="tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading requests…" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="bi-file-earmark-text"
            title={requests.length ? 'No requests in this view' : 'No requests yet'}
            message={requests.length ? 'Try another filter.' : 'Customer requests will appear here.'}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Customer</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Preferred</th>
                  <th>Quotes</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <div className="cell-main">{request.title}</div>
                      <div className="cell-sub">#{request.id} · {formatBudget(request.budget)}</div>
                    </td>
                    <td>{request.customerName}</td>
                    <td>{request.categoryName}</td>
                    <td>{request.city}</td>
                    <td>
                      <div>{formatDate(request.preferredDate)}</div>
                      <div className="cell-sub">{formatTime(request.preferredTime)}</div>
                    </td>
                    <td>{request.quotationCount}</td>
                    <td><StatusBadge status={request.status} /></td>
                    <td>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setDetail(request)}>
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail ? (
        <Modal title={detail.title} onClose={() => setDetail(null)} size="lg">
          <div className="flex-between mb-2">
            <span className="muted small">{detail.categoryName} · {detail.city}</span>
            <StatusBadge status={detail.status} />
          </div>
          <p>{detail.description}</p>
          <dl className="detail-list">
            <div className="detail-row"><dt>Customer</dt><dd>{detail.customerName} · {detail.customerPhone}</dd></div>
            <div className="detail-row"><dt>Address</dt><dd>{detail.addressLine}, {[detail.area, detail.city, detail.pincode].filter(Boolean).join(', ')}</dd></div>
            <div className="detail-row"><dt>Preferred slot</dt><dd>{formatDate(detail.preferredDate)} at {formatTime(detail.preferredTime)}</dd></div>
            <div className="detail-row"><dt>Duration</dt><dd>{detail.durationHours} hour(s)</dd></div>
            <div className="detail-row"><dt>Budget</dt><dd>{formatBudget(detail.budget)}</dd></div>
            <div className="detail-row"><dt>Recipients</dt><dd>{detail.recipientCount}</dd></div>
            <div className="detail-row"><dt>Quotations</dt><dd>{detail.quotationCount}</dd></div>
            <div className="detail-row"><dt>Distribution</dt><dd>{detail.distributionMode === 'ALL_MATCHING' ? 'All matching workers' : 'Selected workers'}</dd></div>
          </dl>
          {detail.imageUrl ? (
            <div className="image-preview mt-2">
              <img src={detail.imageUrl?.startsWith('http') ? detail.imageUrl : `http://localhost:8080${detail.imageUrl}`} alt="Request reference" />
            </div>
          ) : null}
        </Modal>
      ) : null}
    </>
  );
}
