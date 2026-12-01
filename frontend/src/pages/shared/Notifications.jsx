import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDateTime } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';

const ICONS = {
  REQUEST_RECEIVED: 'bi-inbox',
  REQUEST_CREATED: 'bi-file-earmark-plus',
  REQUEST_CANCELLED: 'bi-x-circle',
  QUOTATION_RECEIVED: 'bi-receipt',
  QUOTATION_ACCEPTED: 'bi-check2-circle',
  QUOTATION_WITHDRAWN: 'bi-receipt-cutoff',
  BOOKING_CREATED: 'bi-calendar-plus',
  BOOKING_CONFIRMED: 'bi-calendar-check',
  BOOKING_REJECTED: 'bi-calendar-x',
  BOOKING_CANCELLED: 'bi-calendar-x',
  SERVICE_STARTED: 'bi-play-circle',
  SERVICE_COMPLETED: 'bi-check2-all',
  REVIEW_RECEIVED: 'bi-star',
  PROFILE_APPROVED: 'bi-person-check',
  PROFILE_SUSPENDED: 'bi-person-x',
};

export default function Notifications() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const outlet = useOutletContext();
  const { data, loading, error, reload } = useApi(
    () => api.get('/notifications', { params: { unreadOnly } }).then((r) => r.data),
    [unreadOnly],
  );

  const refreshBadge = async () => {
    if (!outlet?.setUnread) return;
    try {
      const { data: count } = await api.get('/notifications/unread-count');
      outlet.setUnread(count.count || 0);
    } catch {
      /* ignore */
    }
  };

  const markRead = async (notification) => {
    try {
      if (!notification.read) {
        await api.put(`/notifications/${notification.id}/read`);
      }
      await reload();
      refreshBadge();
      if (notification.link) navigate(notification.link);
    } catch {
      toast.error('Could not open that notification.');
    }
  };

  const markAll = async () => {
    try {
      await api.put('/notifications/read-all');
      toast.success('All notifications marked as read.');
      await reload();
      refreshBadge();
    } catch {
      toast.error('Could not update notifications.');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">Every request, quotation and booking update lands here.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={markAll}>
            Mark all as read
          </button>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab ${!unreadOnly ? 'active' : ''}`} onClick={() => setUnreadOnly(false)}>
          All
        </button>
        <button type="button" className={`tab ${unreadOnly ? 'active' : ''}`} onClick={() => setUnreadOnly(true)}>
          Unread only
        </button>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading notifications…" />
        ) : data?.length ? (
          data.map((notification) => (
            <button
              key={notification.id}
              type="button"
              className={`notification-item ${notification.read ? '' : 'unread'}`}
              onClick={() => markRead(notification)}
            >
              <span className={`notification-dot ${notification.read ? 'read' : ''}`} />
              <span className="empty-icon" style={{ width: 36, height: 36, borderRadius: 10, marginBottom: 0, fontSize: '0.95rem' }}>
                <i className={`bi ${ICONS[notification.type] || 'bi-bell'}`} />
              </span>
              <span className="notification-main">
                <strong>{notification.title}</strong>
                <p>{notification.message}</p>
                <small>{formatDateTime(notification.createdAt)}</small>
              </span>
            </button>
          ))
        ) : (
          <EmptyState
            icon="bi-bell-slash"
            title={unreadOnly ? 'No unread notifications' : 'Nothing yet'}
            message="You will be notified here about requests, quotations and bookings."
          />
        )}
      </div>
    </>
  );
}
