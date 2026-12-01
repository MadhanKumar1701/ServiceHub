import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatCurrency, formatDate, formatTime, formatDateTime, initials } from '../../utils/format.js';
import { useAuth } from '../../context/AuthContext.jsx';

const ACTIVE_BOOKING_STATUSES = ['AWAITING_WORKER_CONFIRMATION', 'CONFIRMED', 'IN_PROGRESS'];

export default function CustomerOverview() {
  const { user } = useAuth();
  const { data, loading, error } = useApi(
    () =>
      Promise.all([
        api.get('/requests/my'),
        api.get('/bookings/my'),
        api.get('/notifications', { params: { unreadOnly: true } }),
      ]).then(([requests, bookings, notifications]) => ({
        requests: requests.data,
        bookings: bookings.data,
        notifications: notifications.data,
      })),
    [],
  );

  const suggestions = useApi(
    () => (user?.city
      ? api.get('/workers/suggestions', {
        params: { city: user.city, pincode: user.pincode || '', limit: 3 },
      }).then((response) => response.data)
      : Promise.resolve([])),
    [user?.city, user?.pincode],
  );

  if (loading) return <Loader label="Loading your dashboard…" />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const requests = data?.requests || [];
  const bookings = data?.bookings || [];
  const notifications = data?.notifications || [];
  const suggestedWorkers = suggestions.data || [];

  const openRequests = requests.filter((request) =>
    ['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.status)).length;
  const quotationsReceived = requests.reduce((total, request) => total + (request.quotationCount || 0), 0);
  const activeBookings = bookings.filter((booking) => ACTIVE_BOOKING_STATUSES.includes(booking.status)).length;
  const completedBookings = bookings.filter((booking) => booking.status === 'COMPLETED').length;
  const upcoming = bookings
    .filter((booking) => ACTIVE_BOOKING_STATUSES.includes(booking.status))
    .slice(0, 3);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Hello, {user?.firstName}</h1>
          <p className="page-sub">
            {requests.length === 0
              ? 'Post your first request to start receiving quotations.'
              : `You have ${openRequests} open request${openRequests === 1 ? '' : 's'} and ${activeBookings} active booking${activeBookings === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div className="page-actions">
          <Link to="/customer/requests/new" className="btn btn-primary">
            <i className="bi bi-plus-lg" /> New service request
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Open requests</span>
            <span className="stat-icon"><i className="bi bi-file-earmark-text" /></span>
          </div>
          <div className="stat-value">{openRequests}</div>
          <div className="stat-foot">Waiting for quotations or selection</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Quotations</span>
            <span className="stat-icon"><i className="bi bi-receipt" /></span>
          </div>
          <div className="stat-value">{quotationsReceived}</div>
          <div className="stat-foot">Received across all requests</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Active bookings</span>
            <span className="stat-icon"><i className="bi bi-calendar2-check" /></span>
          </div>
          <div className="stat-value">{activeBookings}</div>
          <div className="stat-foot">Awaiting, confirmed or in progress</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Completed</span>
            <span className="stat-icon"><i className="bi bi-check2-all" /></span>
          </div>
          <div className="stat-value">{completedBookings}</div>
          <div className="stat-foot">Jobs finished successfully</div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-head">
          <div>
            <h2>Suggested professionals near you</h2>
            <span className="muted small">
              {user?.city
                ? `Available in ${user.city}${user.pincode ? ` · ${user.pincode}` : ''}, matched to your location.`
                : 'Add your city to see professionals who serve your area.'}
            </span>
          </div>
          <Link to="/customer/requests/new" className="link-more">Start a request</Link>
        </div>
        <div className="card-body">
          {!user?.city ? (
            <p className="muted small mb-0">
              Update your <Link to="/customer/profile">profile address</Link> to get automatic suggestions.
            </p>
          ) : suggestions.loading ? (
            <div className="loader-block" style={{ padding: '18px 0' }}>
              <span className="spinner" /> Finding professionals near you…
            </div>
          ) : suggestions.error ? (
            <p className="muted small mb-0">{suggestions.error}</p>
          ) : suggestedWorkers.length === 0 ? (
            <p className="muted small mb-0">
              No approved professionals serve {user.city} yet. You can still post a request and new matches will see it.
            </p>
          ) : (
            <div className="worker-grid">
              {suggestedWorkers.map((worker) => (
                <article className="worker-card" key={worker.workerProfileId}>
                  <div className="worker-top">
                    <span className="avatar">{initials(worker.fullName)}</span>
                    <div>
                      <div className="worker-name">{worker.fullName}</div>
                      <div className="worker-role">
                        {worker.categoryName} · {worker.experienceYears} yrs · ★ {Number(worker.averageRating || 0).toFixed(1)}
                      </div>
                    </div>
                  </div>
                  <div className="worker-city">
                    <i className="bi bi-geo-alt" /> {[worker.area, worker.city].filter(Boolean).join(', ')}
                  </div>
                  <p className="worker-bio">{worker.skills || worker.occupation}</p>
                  <div className="worker-foot">
                    <span className="worker-price">
                      {formatCurrency(worker.hourlyRate)}<small> / hour</small>
                    </span>
                    <Link
                      to={`/customer/requests/new?categoryId=${worker.categoryId}&city=${encodeURIComponent(worker.city || user.city)}`}
                      className="btn btn-outline btn-sm"
                    >
                      Request
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-sidebar">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Recent requests</h2>
              <Link to="/customer/requests" className="link-more">View all</Link>
            </div>
            <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {requests.length === 0 ? (
                <EmptyState
                  icon="bi-file-earmark-plus"
                  title="No requests yet"
                  message="Describe a job once and let matching local workers quote for it."
                  action={<Link to="/customer/requests/new" className="btn btn-primary btn-sm">Create a request</Link>}
                />
              ) : (
                <div className="list-stack">
                  {requests.slice(0, 5).map((request) => (
                    <div className="list-item" key={request.id}>
                      <span className="avatar avatar-sm"><i className="bi bi-tools" /></span>
                      <div className="list-main">
                        <strong>{request.title}</strong>
                        <span>
                          {request.categoryName} · {request.city} · {formatDate(request.preferredDate)}
                          {request.quotationCount > 0 ? ` · ${request.quotationCount} quote${request.quotationCount === 1 ? '' : 's'}` : ''}
                        </span>
                      </div>
                      <div className="list-end">
                        <StatusBadge status={request.status} />
                        <div className="mt-1">
                          <Link to={`/customer/requests/${request.id}`} className="link-more">Open</Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Upcoming work</h2>
              <Link to="/customer/bookings" className="link-more">Bookings</Link>
            </div>
            <div className="card-body">
              {upcoming.length === 0 ? (
                <p className="muted small mb-0">No active bookings. Accept a quotation to create one.</p>
              ) : (
                <div className="list-stack">
                  {upcoming.map((booking) => (
                    <div className="list-item" key={booking.id}>
                      <div className="list-main">
                        <strong>{booking.requestTitle}</strong>
                        <span>
                          {booking.workerName} · {formatDate(booking.scheduledDate)} at {formatTime(booking.scheduledTime)}
                        </span>
                      </div>
                      <div className="list-end">
                        <StatusBadge status={booking.status} />
                        <div className="small strong mt-1">{formatCurrency(booking.amount)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Unread notifications</h2>
              <Link to="/customer/notifications" className="link-more">Open</Link>
            </div>
            <div className="card-body">
              {notifications.length === 0 ? (
                <p className="muted small mb-0">You are all caught up.</p>
              ) : (
                <div className="stack">
                  {notifications.slice(0, 3).map((notification) => (
                    <div key={notification.id}>
                      <div className="small strong">{notification.title}</div>
                      <div className="muted small">{notification.message}</div>
                      <div className="small" style={{ color: '#9aa39d' }}>{formatDateTime(notification.createdAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
