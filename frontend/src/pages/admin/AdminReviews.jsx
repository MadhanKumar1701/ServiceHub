import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import { formatDate } from '../../utils/format.js';

export default function AdminReviews() {
  const { data, loading, error } = useApi(() => api.get('/admin/reviews').then((r) => r.data), []);
  const reviews = data || [];
  const average = reviews.length
    ? (reviews.reduce((total, review) => total + review.rating, 0) / reviews.length).toFixed(2)
    : '0.00';

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Reviews</h1>
          <p className="page-sub">Every review left on a completed booking.</p>
        </div>
        <div className="role-note">
          Platform average: <strong>{average}</strong> from {reviews.length} review(s)
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading reviews…" />
        ) : reviews.length === 0 ? (
          <EmptyState icon="bi-star" title="No reviews yet" message="Reviews appear after customers complete bookings." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Customer</th>
                  <th>Job</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((review) => (
                  <tr key={review.id}>
                    <td className="cell-main">{review.workerName}</td>
                    <td>{review.customerName}</td>
                    <td className="cell-sub" style={{ maxWidth: 220 }}>{review.requestTitle}</td>
                    <td><RatingStars value={review.rating} /></td>
                    <td style={{ maxWidth: 360 }}>{review.comment || <span className="muted">No comment</span>}</td>
                    <td>{formatDate(review.createdAt?.slice(0, 10))}</td>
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
