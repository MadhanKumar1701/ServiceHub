import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { apiMessage, assetUrl } from '../../services/api.js';
import ProtectedImage from '../../components/ProtectedImage.jsx';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import { formatBudget, formatCurrency, formatDate, formatTime, initials, titleCase } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function RequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([
        api.get(`/requests/${id}`),
        api.get(`/quotations/request/${id}`),
        api.get(`/requests/${id}/recipients`),
      ]).then(async ([request, quotations, recipients]) => {
        let matching = null;
        if (['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.data.status)) {
          try {
            const response = await api.get('/requests/matching', {
              params: {
                categoryId: request.data.categoryId,
                city: request.data.city,
                pincode: request.data.pincode || '',
              },
            });
            matching = response.data;
          } catch {
            // A failed live-count lookup must not hide the request details.
            matching = null;
          }
        }
        return {
          request: request.data,
          quotations: quotations.data,
          recipients: recipients.data,
          matching,
        };
      }),
    [id],
  );
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [accepting, setAccepting] = useState(false);

  if (loading) return <Loader label="Loading request and quotations…" />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const request = data.request;
  const quotations = data.quotations || [];
  const recipients = data.recipients || [];
  const matching = data.matching;
  const matchingCount = Array.isArray(matching) ? matching.length : null;
  const lowestPending = quotations
    .filter((quotation) => quotation.status === 'PENDING')
    .reduce((min, quotation) => (!min || quotation.estimatedTotal < min ? quotation.estimatedTotal : min), null);
  const canSelect = ['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.status);

  const acceptQuotation = async () => {
    if (!acceptTarget) return;
    setAccepting(true);
    try {
      await api.post(`/quotations/${acceptTarget.id}/accept`);
      toast.success('Quotation accepted. The worker has been asked to confirm.');
      setAcceptTarget(null);
      navigate('/customer/bookings');
    } catch (err) {
      toast.error(apiMessage(err, 'Could not accept the quotation.'));
      setAccepting(false);
      await reload();
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/customer/requests" className="link-more">← Back to requests</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>{request.title}</h1>
          <p className="page-sub">{request.categoryName} · {request.city} · created {formatDate(request.createdAt?.slice(0, 10))}</p>
        </div>
        <StatusBadge status={request.status} />
      </div>

      <div className="grid grid-sidebar">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>Request details</h2></div>
            <div className="card-body">
              <p>{request.description}</p>
              {request.imageUrl ? (
                <div className="image-preview">
                  <ProtectedImage path={request.imageUrl} alt="Reference for the request" />
                </div>
              ) : null}
              <dl className="detail-list mt-3">
                <div className="detail-row"><dt>Address</dt><dd>{request.addressLine}, {[request.area, request.city, request.pincode].filter(Boolean).join(', ')}</dd></div>
                <div className="detail-row"><dt>Preferred slot</dt><dd>{formatDate(request.preferredDate)} at {formatTime(request.preferredTime)}</dd></div>
                <div className="detail-row"><dt>Duration</dt><dd>{request.durationHours} hour{request.durationHours === 1 ? '' : 's'}</dd></div>
                <div className="detail-row"><dt>Budget</dt><dd>{formatBudget(request.budget)}</dd></div>
                <div className="detail-row"><dt>Urgency</dt><dd>{titleCase(request.urgency)}</dd></div>
                <div className="detail-row"><dt>Distribution</dt><dd>{request.distributionMode === 'ALL_MATCHING' ? 'All matching workers' : 'Selected workers'}</dd></div>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Received quotations ({quotations.length})</h2>
              <span className="muted small">Compare before you choose</span>
            </div>
            <div className="card-body">
              {quotations.length === 0 ? (
                <EmptyState
                  icon="bi-receipt"
                  title="No quotations yet"
                  message="Matching workers have been notified. Quotations appear here as they respond."
                  action={<Link to="/customer/requests" className="btn btn-outline btn-sm">Back to requests</Link>}
                />
              ) : (
                <div className="quote-grid">
                  {quotations.map((quotation) => (
                    <article className={`quote-card ${quotation.status === 'ACCEPTED' ? 'accepted' : ''}`} key={quotation.id}>
                      <div className="quote-head">
                        <span className="avatar">
                          {quotation.profilePhotoUrl ? <img src={assetUrl(quotation.profilePhotoUrl)} alt="" /> : initials(quotation.workerName)}
                        </span>
                        <div className="grow">
                          <div className="strong">{quotation.workerName}</div>
                          <div className="muted small">{quotation.occupation} · {quotation.experienceYears} yrs</div>
                          <RatingStars value={quotation.averageRating} count={quotation.totalReviews} />
                        </div>
                        <StatusBadge status={quotation.status} />
                      </div>

                      <div className="flex-between">
                        <div className="quote-price">
                          {formatCurrency(quotation.estimatedTotal)}
                          <div><small>{titleCase(quotation.pricingType)} · {formatCurrency(quotation.amount)} base</small></div>
                        </div>
                        {lowestPending !== null && quotation.estimatedTotal === lowestPending && quotation.status === 'PENDING' ? (
                          <span className="badge badge-success">Lowest quote</span>
                        ) : null}
                      </div>

                      <div className="quote-points mt-2">
                        <span><i className="bi bi-clock" /> {quotation.estimatedHours}h estimated</span>
                        <span><i className="bi bi-calendar" /> {formatDate(quotation.availableDate)}</span>
                        {quotation.availableTime ? <span><i className="bi bi-alarm" /> {formatTime(quotation.availableTime)}</span> : null}
                        {quotation.validUntil ? <span><i className="bi bi-hourglass-split" /> valid to {formatDate(quotation.validUntil)}</span> : null}
                      </div>

                      {quotation.notes ? <div className="quote-notes">{quotation.notes}</div> : null}

                      <div className="flex-between">
                        <Link to={`/workers/${quotation.workerId}`} className="link-more">View worker profile</Link>
                        {quotation.status === 'PENDING' && canSelect ? (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAcceptTarget(quotation)}>
                            Accept quotation
                          </button>
                        ) : quotation.status === 'ACCEPTED' ? (
                          <span className="small strong" style={{ color: 'var(--brand)' }}>Selected</span>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Recipients ({recipients.length})</h2>
              {matchingCount !== null ? (
                <span className="muted small">
                  {matchingCount} matching now
                </span>
              ) : null}
            </div>
            <div className="card-body">
              {recipients.length === 0 ? (
                <p className="muted small mb-0">
                  {matchingCount > 0
                    ? `No worker had been notified when this request was posted, but ${matchingCount} professional${matchingCount === 1 ? '' : 's'} currently match and can see it. Quotations will appear here as they respond.`
                    : 'No eligible workers matched this request when it was posted, and none match right now. Cancel it and post again once workers register in this category and city.'}
                </p>
              ) : (
                <div className="stack">
                  {recipients.map((worker) => (
                    <div className="list-item" key={worker.workerProfileId} style={{ padding: '10px 0' }}>
                      <span className="avatar avatar-sm">
                        {worker.profilePhotoUrl ? <img src={assetUrl(worker.profilePhotoUrl)} alt="" /> : initials(worker.fullName)}
                      </span>
                      <div className="list-main">
                        <strong>{worker.fullName}</strong>
                        <span>{worker.occupation} · {worker.city}</span>
                      </div>
                      <Link to={`/workers/${worker.workerProfileId}`} className="link-more">View</Link>
                    </div>
                  ))}
                </div>
              )}
              {matchingCount !== null ? (
                <p className="muted small mt-2 mb-0">
                  {matchingCount} professional{matchingCount === 1 ? '' : 's'} currently match this
                  request. Newly registered or newly available workers are included automatically.
                </p>
              ) : null}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h2>What happens next?</h2></div>
            <div className="card-body">
              <ol className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
                <li>Accept one quotation — competing quotations close automatically.</li>
                <li>The chosen worker confirms or declines the booking.</li>
                <li>After confirmation the worker starts and completes the job.</li>
                <li>You review the worker once the booking is completed.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      {acceptTarget ? (
        <Modal
          title="Accept this quotation?"
          onClose={() => setAcceptTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setAcceptTarget(null)}>Not yet</button>
              <button type="button" className="btn btn-primary" onClick={acceptQuotation} disabled={accepting}>
                {accepting ? 'Accepting…' : 'Accept and request confirmation'}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            You are selecting <strong>{acceptTarget.workerName}</strong> for{' '}
            <strong>{formatCurrency(acceptTarget.estimatedTotal)}</strong>.
          </p>
          <p className="muted small mb-0">
            All other pending quotations for this request will be closed. The worker still has to
            confirm the job before it becomes a confirmed booking.
          </p>
        </Modal>
      ) : null}
    </>
  );
}
