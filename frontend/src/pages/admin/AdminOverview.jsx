import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatCurrency, formatDate, formatTime } from '../../utils/format.js';

export default function AdminOverview() {
  const { data, loading, error } = useApi(() => api.get('/admin/dashboard').then((r) => r.data), []);

  if (loading) return <Loader label="Loading platform overview…" />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const stats = data;
  const maxCategory = Math.max(1, ...(stats.categoryBreakdown || []).map((item) => item.requestCount));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Platform overview</h1>
          <p className="page-sub">Live counts from the ServiceHub database — no sample figures.</p>
        </div>
        <div className="page-actions">
          <Link to="/admin/workers" className="btn btn-outline">Manage workers</Link>
          <Link to="/admin/categories" className="btn btn-primary">Categories</Link>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Customers</span>
            <span className="stat-icon"><i className="bi bi-people" /></span>
          </div>
          <div className="stat-value">{stats.totalCustomers}</div>
          <div className="stat-foot">Registered customer accounts</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Workers</span>
            <span className="stat-icon"><i className="bi bi-person-badge" /></span>
          </div>
          <div className="stat-value">{stats.totalWorkers}</div>
          <div className="stat-foot">{stats.pendingWorkers} awaiting approval</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Requests</span>
            <span className="stat-icon"><i className="bi bi-file-earmark-text" /></span>
          </div>
          <div className="stat-value">{stats.totalRequests}</div>
          <div className="stat-foot">{stats.openRequests} still open</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Bookings</span>
            <span className="stat-icon"><i className="bi bi-calendar2-check" /></span>
          </div>
          <div className="stat-value">{stats.totalBookings}</div>
          <div className="stat-foot">{stats.activeBookings} active · {stats.completedBookings} completed</div>
        </div>
      </div>

      <div className="grid grid-sidebar">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Recent requests</h2>
              <Link to="/admin/requests" className="link-more">View all</Link>
            </div>
            {stats.recentRequests?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Request</th><th>Customer</th><th>City</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {stats.recentRequests.map((request) => (
                      <tr key={request.id}>
                        <td>
                          <div className="cell-main">{request.title}</div>
                          <div className="cell-sub">{request.categoryName}</div>
                        </td>
                        <td>{request.customerName}</td>
                        <td>{request.city}</td>
                        <td><StatusBadge status={request.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted small" style={{ padding: '18px 22px', margin: 0 }}>No requests yet.</p>}
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Recent bookings</h2>
              <Link to="/admin/bookings" className="link-more">View all</Link>
            </div>
            {stats.recentBookings?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Job</th><th>Worker</th><th>Schedule</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {stats.recentBookings.map((booking) => (
                      <tr key={booking.id}>
                        <td><div className="cell-main">{booking.requestTitle}</div><div className="cell-sub">{booking.customerName}</div></td>
                        <td>{booking.workerName}</td>
                        <td>{formatDate(booking.scheduledDate)}<div className="cell-sub">{formatTime(booking.scheduledTime)}</div></td>
                        <td><StatusBadge status={booking.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted small" style={{ padding: '18px 22px', margin: 0 }}>No bookings yet.</p>}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>Completed value</h2></div>
            <div className="card-body">
              <div className="stat-value" style={{ fontSize: '1.8rem' }}>{formatCurrency(stats.completedRevenue)}</div>
              <p className="muted small mt-1 mb-0">
                Sum of accepted quotation amounts for completed bookings.
              </p>
              <hr className="divider" />
              <dl className="detail-list">
                <div className="detail-row"><dt>Quotations</dt><dd>{stats.totalQuotations}</dd></div>
                <div className="detail-row"><dt>Cancelled / rejected</dt><dd>{stats.cancelledBookings}</dd></div>
                <div className="detail-row"><dt>Average rating</dt><dd>{Number(stats.averageRating || 0).toFixed(1)} / 5</dd></div>
                <div className="detail-row"><dt>Reviews</dt><dd>{stats.totalReviews}</dd></div>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h2>Requests by category</h2></div>
            <div className="card-body">
              {stats.categoryBreakdown?.length ? (
                stats.categoryBreakdown.map((item) => (
                  <div className="bar-row" key={item.categoryName}>
                    <span className="bar-label">{item.categoryName}</span>
                    <div className="bar"><div className="bar-fill" style={{ width: `${(item.requestCount / maxCategory) * 100}%` }} /></div>
                    <span className="bar-value">{item.requestCount}</span>
                  </div>
                ))
              ) : (
                <p className="muted small mb-0">No request data yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
