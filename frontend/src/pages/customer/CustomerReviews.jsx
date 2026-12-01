import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import { formatDate, initials } from '../../utils/format.js';

export default function CustomerReviews() {
  const { data, loading, error } = useApi(
    () =>
      Promise.all([api.get('/reviews/my'), api.get('/bookings/my')]).then(([reviews, bookings]) => ({
        reviews: reviews.data,
        pending: bookings.data.filter((booking) => booking.status === 'COMPLETED' && !booking.hasReview),
      })),
    [],
  );

  if (loading) return <Loader label="Loading reviews…" />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const reviews = data?.reviews || [];
  const pending = data?.pending || [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Reviews and ratings</h1>
          <p className="page-sub">Reviews are only possible after a booking is completed.</p>
        </div>
        <div className="page-actions">
          <Link to="/customer/bookings" className="btn btn-outline btn-sm">Go to bookings</Link>
        </div>
      </div>

      {pending.length ? (
        <div className="card mb-3">
          <div className="card-head"><h2>Awaiting your review</h2></div>
          <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {pending.map((booking) => (
              <div className="list-item" key={booking.id}>
                <div className="list-main">
                  <strong>{booking.requestTitle}</strong>
                  <span>{booking.workerName} · completed {formatDate(booking.completedAt?.slice(0, 10))}</span>
                </div>
                <Link to="/customer/bookings" className="btn btn-primary btn-sm">Leave a review</Link>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="card">
        <div className="card-head">
          <h2>Your reviews</h2>
          <span className="muted small">{reviews.length} submitted</span>
        </div>
        <div className="card-body">
          {reviews.length === 0 ? (
            <EmptyState
              icon="bi-star"
              title="No reviews yet"
              message="Once a booking is completed you can rate the worker and describe your experience."
              action={<Link to="/customer/bookings" className="btn btn-outline btn-sm">View bookings</Link>}
            />
          ) : (
            <div className="grid grid-2">
              {reviews.map((review) => (
                <div className="review-card" key={review.id}>
                  <div className="review-top">
                    <span className="avatar avatar-sm">{initials(review.workerName)}</span>
                    <div>
                      <div className="strong small">{review.workerName}</div>
                      <div className="muted small">{review.requestTitle} · {formatDate(review.createdAt?.slice(0, 10))}</div>
                    </div>
                    <span style={{ marginLeft: 'auto' }}><RatingStars value={review.rating} /></span>
                  </div>
                  <p className="review-text">{review.comment || 'No written comment.'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
