import { Link, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import Loader from '../components/Loader.jsx';
import RatingStars from '../components/RatingStars.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import api, { assetUrl } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import { formatCurrency, formatDate, initials } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function WorkerPublicProfile() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const worker = useApi(() => api.get(`/workers/id/${id}`).then((r) => r.data), [id]);
  const reviews = useApi(() => api.get(`/reviews/worker/${id}`).then((r) => r.data), [id]);

  if (worker.loading) {
    return (
      <div className="page">
        <Navbar />
        <Loader label="Loading worker profile…" />
      </div>
    );
  }

  if (worker.error || !worker.data) {
    return (
      <div className="page">
        <Navbar />
        <div className="shell" style={{ padding: '80px 24px' }}>
          <div className="card card-pad">
            <h2>Worker not found</h2>
            <p className="muted">{worker.error || 'This profile does not exist.'}</p>
            <Link to="/" className="btn btn-primary">Back to ServiceHub</Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const profile = worker.data;
  const canRequest = isAuthenticated && user.role === 'CUSTOMER';
  const requestLink = `/customer/requests/new?categoryId=${profile.categoryId}&city=${encodeURIComponent(profile.city || '')}`;

  return (
    <div className="page">
      <Navbar />
      <div className="shell" style={{ padding: '40px 24px 72px' }}>
        <div className="card card-pad">
          <div className="profile-banner">
            <span className="avatar avatar-lg">
              {profile.profilePhotoUrl ? <img src={assetUrl(profile.profilePhotoUrl)} alt="" /> : initials(profile.fullName)}
            </span>
            <div style={{ flex: 1, minWidth: 220 }}>
              <h2>{profile.fullName}</h2>
              <p className="muted" style={{ margin: '2px 0 8px' }}>
                {profile.occupation} · {profile.categoryName}
              </p>
              <div className="flex" style={{ flexWrap: 'wrap', gap: 16 }}>
                <span className="worker-city"><i className="bi bi-geo-alt" /> {profile.city}</span>
                <span className="worker-city"><i className="bi bi-briefcase" /> {profile.experienceYears} years experience</span>
                <StatusBadge status={profile.approved ? 'APPROVED' : 'SUSPENDED'} />
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <RatingStars value={profile.averageRating} count={profile.totalReviews} size="lg" />
              <p className="muted small" style={{ margin: '8px 0 12px' }}>
                {profile.hourlyRate ? `${formatCurrency(profile.hourlyRate)} / hour` : 'Rate on request'}
                {profile.dailyRate ? ` · ${formatCurrency(profile.dailyRate)} / day` : ''}
              </p>
              {canRequest ? (
                <Link to={requestLink} className="btn btn-primary">Request this professional</Link>
              ) : (
                <Link to="/signup/customer" className="btn btn-primary">Sign up to request</Link>
              )}
            </div>
          </div>

          <hr className="divider" />

          <div className="grid grid-2">
            <div>
              <h3 className="mt-0">About</h3>
              <p className="muted">{profile.description || 'This professional has not added a description yet.'}</p>

              <div className="form-section-title">Skills</div>
              <div className="pill-row">
                {(profile.skills || 'General ' + profile.categoryName)
                  .split(',')
                  .map((skill) => skill.trim())
                  .filter(Boolean)
                  .map((skill) => <span className="pill" key={skill}>{skill}</span>)}
              </div>

              <div className="form-section-title">Languages</div>
              <p className="muted">{profile.languages || 'Not specified'}</p>
            </div>

            <div>
              <h3 className="mt-0">Working details</h3>
              <dl className="detail-list">
                <div className="detail-row">
                  <dt>Working days</dt>
                  <dd>{profile.workingDays || 'Not specified'}</dd>
                </div>
                <div className="detail-row">
                  <dt>Working hours</dt>
                  <dd>
                    {profile.availableFrom && profile.availableTo
                      ? `${profile.availableFrom} – ${profile.availableTo}`
                      : 'Not specified'}
                  </dd>
                </div>
                <div className="detail-row">
                  <dt>Availability</dt>
                  <dd>{profile.available ? 'Available for new work' : 'Currently unavailable'}</dd>
                </div>
                <div className="detail-row">
                  <dt>Contact</dt>
                  <dd className="muted small">
                    Shared with the professional once a booking is confirmed.
                  </dd>
                </div>
              </dl>

              <div className="form-section-title">Service areas</div>
              <div className="pill-row">
                {profile.serviceAreas?.length
                  ? profile.serviceAreas.map((area, index) => (
                      <span className="pill" key={`${area.city}-${area.area}-${area.pincode}-${index}`}>
                        {[area.area, area.city, area.pincode].filter(Boolean).join(', ')}
                      </span>
                    ))
                  : <span className="muted small">No service areas listed.</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="card mt-3">
          <div className="card-head">
            <h2>Reviews</h2>
            <span className="muted small">Only completed bookings can be reviewed.</span>
          </div>
          <div className="card-body">
            {reviews.loading ? (
              <Loader label="Loading reviews…" />
            ) : reviews.data?.length ? (
              <div className="grid grid-2">
                {reviews.data.map((review) => (
                  <div className="review-card" key={review.id}>
                    <div className="review-top">
                      <span className="avatar avatar-sm">{initials(review.customerName)}</span>
                      <div>
                        <div className="strong small">{review.customerName}</div>
                        <div className="muted small">{formatDate(review.createdAt?.slice(0, 10))}</div>
                      </div>
                      <span style={{ marginLeft: 'auto' }}><RatingStars value={review.rating} /></span>
                    </div>
                    <p className="review-text">{review.comment || 'No written comment.'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted mb-0">No reviews yet. Reviews appear after a completed booking.</p>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
