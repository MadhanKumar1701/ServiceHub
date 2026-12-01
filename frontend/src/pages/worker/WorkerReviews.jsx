import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import { formatDate, initials } from '../../utils/format.js';
import { useWorkerLanguage } from '../../context/WorkerLanguageContext.jsx';

export default function WorkerReviews() {
  const { t, locale } = useWorkerLanguage();
  const { data, loading, error } = useApi(
    () =>
      Promise.all([api.get('/workers/profile'), api.get('/reviews/worker')]).then(([profile, reviews]) => ({
        profile: profile.data,
        reviews: reviews.data,
      })),
    [],
  );

  if (loading) return <Loader label={t('reviews.loading')} />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const { profile, reviews } = data;
  const average = Number(profile.averageRating || 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('reviews.title')}</h1>
          <p className="page-sub">{t('reviews.subtitle')}</p>
        </div>
        <div className="page-actions">
          <Link to="/worker/profile" className="btn btn-outline btn-sm">{t('reviews.editProfile')}</Link>
        </div>
      </div>

      <div className="grid grid-3 mb-3">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('reviews.averageRating')}</span>
            <span className="stat-icon"><i className="bi bi-star" /></span>
          </div>
          <div className="stat-value">{average.toFixed(1)}</div>
          <div className="stat-foot"><RatingStars value={average} /></div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('reviews.reviews')}</span>
            <span className="stat-icon"><i className="bi bi-chat-left-text" /></span>
          </div>
          <div className="stat-value">{profile.totalReviews || 0}</div>
          <div className="stat-foot">{t('reviews.fromCompleted')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('reviews.profileVisibility')}</span>
            <span className="stat-icon"><i className="bi bi-eye" /></span>
          </div>
          <div className="stat-value" style={{ fontSize: '1.2rem', paddingTop: 6 }}>
            {profile.approved ? t('reviews.listed') : t('reviews.suspended')}
          </div>
          <div className="stat-foot">{profile.available ? t('reviews.available') : t('reviews.unavailable')}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>{t('reviews.customerReviews')}</h2>
          <span className="muted small">{t('reviews.total', { count: reviews.length })}</span>
        </div>
        <div className="card-body">
          {reviews.length === 0 ? (
            <EmptyState
              icon="bi-star"
              title={t('reviews.noReviews')}
              message={t('reviews.noReviewsMessage')}
              action={<Link to="/worker/jobs" className="btn btn-outline btn-sm">{t('reviews.viewJobs')}</Link>}
            />
          ) : (
            <div className="grid grid-2">
              {reviews.map((review) => (
                <div className="review-card" key={review.id}>
                  <div className="review-top">
                    <span className="avatar avatar-sm">{initials(review.customerName)}</span>
                    <div>
                      <div className="strong small">{review.customerName}</div>
                      <div className="muted small">{review.requestTitle} · {formatDate(review.createdAt?.slice(0, 10), locale)}</div>
                    </div>
                    <span style={{ marginLeft: 'auto' }}><RatingStars value={review.rating} /></span>
                  </div>
                  <p className="review-text">{review.comment || t('reviews.noComment')}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
