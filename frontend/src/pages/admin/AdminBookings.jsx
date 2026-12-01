import { useMemo, useState } from 'react';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatCurrency, formatDate, formatTime } from '../../utils/format.js';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'AWAITING_WORKER_CONFIRMATION', label: 'Awaiting' },
  { id: 'CONFIRMED', label: 'Confirmed' },
  { id: 'IN_PROGRESS', label: 'In progress' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CLOSED', label: 'Cancelled / rejected' },
];

export default function AdminBookings() {
  const { data, loading, error } = useApi(() => api.get('/admin/bookings').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');

  const bookings = data || [];
  const visible = useMemo(() => {
    if (tab === 'ALL') return bookings;
    if (tab === 'CLOSED') return bookings.filter((booking) => ['CANCELLED', 'REJECTED'].includes(booking.status));
    return bookings.filter((booking) => booking.status === tab);
  }, [bookings, tab]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Bookings</h1>
          <p className="page-sub">All bookings and their current lifecycle state.</p>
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
          <Loader label="Loading bookings…" />
        ) : visible.length === 0 ? (
          <EmptyState icon="bi-calendar2-check" title="No bookings in this stage" message="Bookings are created when a customer accepts a quotation." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Customer</th>
                  <th>Worker</th>
                  <th>Schedule</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <div className="cell-main">{booking.requestTitle}</div>
                      <div className="cell-sub">#{booking.id} · {booking.categoryName}</div>
                    </td>
                    <td>{booking.customerName}</td>
                    <td>
                      <div>{booking.workerName}</div>
                      <div className="cell-sub">{booking.workerOccupation}</div>
                    </td>
                    <td>
                      <div>{formatDate(booking.scheduledDate)}</div>
                      <div className="cell-sub">{formatTime(booking.scheduledTime)}</div>
                    </td>
                    <td className="cell-main">{formatCurrency(booking.amount)}</td>
                    <td><StatusBadge status={booking.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
