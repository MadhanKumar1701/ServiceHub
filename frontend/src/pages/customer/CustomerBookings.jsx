import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiMessage } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import { formatCurrency, formatDate, formatTime, titleCase } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'AWAITING_WORKER_CONFIRMATION', label: 'Awaiting confirmation' },
  { id: 'CONFIRMED', label: 'Confirmed' },
  { id: 'IN_PROGRESS', label: 'In progress' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled / rejected' },
];

export default function CustomerBookings() {
  const { data, loading, error, reload } = useApi(() => api.get('/bookings/my').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const toast = useToast();

  const bookings = data || [];
  const visible = useMemo(() => {
    if (tab === 'ALL') return bookings;
    if (tab === 'CANCELLED') return bookings.filter((booking) => ['CANCELLED', 'REJECTED'].includes(booking.status));
    return bookings.filter((booking) => booking.status === tab);
  }, [bookings, tab]);

  const submitReview = async (event) => {
    event.preventDefault();
    if (!reviewTarget) return;
    setSavingReview(true);
    try {
      await api.post('/reviews', { bookingId: reviewTarget.id, rating, comment: comment.trim() });
      toast.success('Review submitted. Thank you.');
      setReviewTarget(null);
      setRating(5);
      setComment('');
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Could not submit the review.'));
    } finally {
      setSavingReview(false);
    }
  };

  const cancelBooking = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.post(`/bookings/${cancelTarget.id}/cancel`, { reason: 'Cancelled by customer' });
      toast.success('Booking cancelled.');
      setCancelTarget(null);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Could not cancel this booking.'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Bookings</h1>
          <p className="page-sub">Every accepted quotation becomes a booking you can track here.</p>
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

      {loading ? (
        <Loader label="Loading bookings…" />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-calendar2-check"
            title="No bookings in this stage"
            message="Accept a quotation from one of your requests to create a booking."
            action={<Link to="/customer/requests" className="btn btn-outline btn-sm">View requests</Link>}
          />
        </div>
      ) : (
        <div className="grid grid-2">
          {visible.map((booking) => (
            <article className="card card-pad" key={booking.id}>
              <div className="flex-between">
                <div>
                  <div className="muted small">{booking.categoryName} · {booking.city}</div>
                  <h3 style={{ margin: '4px 0 6px' }}>{booking.requestTitle}</h3>
                  <div className="small muted">with <strong>{booking.workerName}</strong> · {booking.workerOccupation}</div>
                </div>
                <StatusBadge status={booking.status} />
              </div>

              <dl className="detail-list mt-2">
                <div className="detail-row"><dt>Schedule</dt><dd>{formatDate(booking.scheduledDate)} at {formatTime(booking.scheduledTime)}</dd></div>
                <div className="detail-row"><dt>Amount</dt><dd>{formatCurrency(booking.amount)}</dd></div>
                <div className="detail-row"><dt>Address</dt><dd>{booking.addressLine}</dd></div>
                <div className="detail-row"><dt>Worker phone</dt><dd>{booking.workerPhone}</dd></div>
              </dl>

              {booking.status === 'AWAITING_WORKER_CONFIRMATION' ? (
                <div className="alert alert-warn mt-2 mb-0">
                  Waiting for {booking.workerName} to confirm. You can cancel until they confirm.
                </div>
              ) : null}
              {booking.status === 'IN_PROGRESS' ? (
                <div className="alert alert-info mt-2 mb-0">The worker has started this job.</div>
              ) : null}
              {booking.status === 'REJECTED' ? (
                <div className="alert alert-error mt-2 mb-0">
                  The worker declined this job{booking.cancellationReason ? `: ${booking.cancellationReason}` : '.'}
                </div>
              ) : null}
              {booking.status === 'CANCELLED' && booking.cancellationReason ? (
                <div className="alert alert-error mt-2 mb-0">Cancelled: {booking.cancellationReason}</div>
              ) : null}

              <div className="flex-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginTop: 14 }}>
                <Link to={`/customer/requests/${booking.requestId}`} className="link-more">View original request</Link>
                <div className="flex">
                  {['AWAITING_WORKER_CONFIRMATION', 'CONFIRMED'].includes(booking.status) ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCancelTarget(booking)}>
                      Cancel
                    </button>
                  ) : null}
                  {booking.status === 'COMPLETED' ? (
                    booking.hasReview ? (
                      <span className="badge badge-success">Reviewed</span>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setReviewTarget(booking)}>
                        Leave a review
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {reviewTarget ? (
        <Modal
          title={`Review ${reviewTarget.workerName}`}
          onClose={() => setReviewTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setReviewTarget(null)}>Cancel</button>
              <button type="submit" form="review-form" className="btn btn-primary" disabled={savingReview}>
                {savingReview ? 'Submitting…' : 'Submit review'}
              </button>
            </>
          }
        >
          <form id="review-form" onSubmit={submitReview}>
            <p className="muted small">
              {reviewTarget.requestTitle} · completed {formatDate(reviewTarget.completedAt?.slice(0, 10))}
            </p>
            <div className="field">
              <label>Your rating</label>
              <RatingStars value={rating} onChange={setRating} size="lg" />
              <span className="hint">{titleCase(String(rating))} of 5</span>
            </div>
            <div className="field">
              <label htmlFor="review-comment">Comment (optional)</label>
              <textarea
                id="review-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="How was the quality, punctuality and communication?"
                maxLength={1000}
              />
            </div>
          </form>
        </Modal>
      ) : null}

      {cancelTarget ? (
        <Modal
          title="Cancel this booking?"
          onClose={() => setCancelTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>Keep booking</button>
              <button type="button" className="btn btn-danger" onClick={cancelBooking} disabled={cancelling}>
                {cancelling ? 'Cancelling…' : 'Cancel booking'}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            The booking for <strong>{cancelTarget.requestTitle}</strong> will be cancelled. The
            worker will be notified and the request will close.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
