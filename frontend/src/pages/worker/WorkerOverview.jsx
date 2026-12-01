import { Link, useOutletContext } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatBudget, formatCurrency, formatDate, formatTime } from '../../utils/format.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorkerLanguage, workerStatusLabel } from '../../context/WorkerLanguageContext.jsx';

export default function WorkerOverview() {
  const { user } = useAuth();
  const { t, locale } = useWorkerLanguage();
  const outlet = useOutletContext();
  const { data, loading, error } = useApi(
    () =>
      Promise.all([
        api.get('/workers/dashboard'),
        api.get('/requests/inbox'),
        api.get('/bookings/my'),
        api.get('/workers/profile'),
      ]).then(([dashboard, inbox, bookings, profile]) => ({
        dashboard: dashboard.data,
        inbox: inbox.data,
        bookings: bookings.data,
        profile: profile.data,
      })),
    [],
  );

  if (loading) return <Loader label={t('common.loading')} />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const dashboard = data?.dashboard || {};
  const inbox = data?.inbox || [];
  const bookings = data?.bookings || [];
  const profile = data?.profile;
  const awaiting = bookings.filter((booking) => booking.status === 'AWAITING_WORKER_CONFIRMATION');
  const activeJobs = bookings.filter((booking) => ['CONFIRMED', 'IN_PROGRESS'].includes(booking.status));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('overview.greeting', { name: user?.firstName })}</h1>
          <p className="page-sub">
            {profile?.available ? t('overview.available') : t('overview.unavailable')}
            {' '}
            {profile?.city ? t('overview.serving', { city: profile.city }) : ''}
          </p>
        </div>
        <div className="page-actions">
          <Link to="/worker/requests" className="btn btn-outline">{t('overview.incomingRequests')}</Link>
          <Link to="/worker/jobs" className="btn btn-primary">{t('overview.viewJobs')}</Link>
        </div>
      </div>

      {profile && !profile.approved ? (
        <div className="alert alert-warn">
          {profile.available
            ? t('overview.pendingApprovalAlert')
            : t('overview.suspendedAlert')}
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('overview.newRequests')}</span>
            <span className="stat-icon"><i className="bi bi-inbox" /></span>
          </div>
          <div className="stat-value">{dashboard.newRequests ?? 0}</div>
          <div className="stat-foot">{t('overview.newRequestsFoot')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('overview.awaitingConfirmation')}</span>
            <span className="stat-icon"><i className="bi bi-hourglass-split" /></span>
          </div>
          <div className="stat-value">{dashboard.awaitingConfirmation ?? 0}</div>
          <div className="stat-foot">{t('overview.awaitingFoot')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('overview.completedJobs')}</span>
            <span className="stat-icon"><i className="bi bi-check2-all" /></span>
          </div>
          <div className="stat-value">{dashboard.completedJobs ?? 0}</div>
          <div className="stat-foot">{t('overview.inProgressFoot', { count: dashboard.inProgressJobs ?? 0 })}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('overview.completedEarnings')}</span>
            <span className="stat-icon"><i className="bi bi-cash-coin" /></span>
          </div>
          <div className="stat-value" style={{ fontSize: '1.5rem' }}>{formatCurrency(dashboard.completedEarnings, locale)}</div>
          <div className="stat-foot">{t('overview.completedEarningsFoot')}</div>
        </div>
      </div>

      <div className="grid grid-sidebar">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>{t('overview.latestRequests')}</h2>
              <Link to="/worker/requests" className="link-more">{t('common.viewAll')}</Link>
            </div>
            <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {inbox.length === 0 ? (
                <EmptyState
                  icon="bi-inbox"
                  title={t('overview.noRequestsTitle')}
                  message={t('overview.noRequestsMessage')}
                  action={<Link to="/worker/availability" className="btn btn-outline btn-sm">{t('overview.checkAreas')}</Link>}
                />
              ) : (
                <div className="list-stack">
                  {inbox.slice(0, 4).map((request) => (
                    <div className="list-item" key={request.id}>
                      <div className="list-main">
                        <strong>{request.title}</strong>
                        <span>
                          {request.categoryName} · {request.city} · {formatDate(request.preferredDate, locale)}
                          {' · '}{formatBudget(request.budget, { locale, emptyLabel: t('common.noBudget') })}
                        </span>
                      </div>
                      <div className="list-end">
                        {request.myQuotationStatus ? (
                          <StatusBadge status={request.myQuotationStatus} label={workerStatusLabel(t, request.myQuotationStatus)} />
                        ) : (
                          <StatusBadge status={request.status} label={workerStatusLabel(t, request.status)} />
                        )}
                        <div className="mt-1">
                          <Link to={`/worker/requests/${request.id}`} className="link-more">{t('common.open')}</Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>{t('overview.jobsNeedingAction')}</h2>
              <Link to="/worker/jobs" className="link-more">{t('overview.allJobs')}</Link>
            </div>
            <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
              {awaiting.length === 0 ? (
                <p className="muted small" style={{ padding: '14px 0', margin: 0 }}>
                  {t('overview.noAwaiting')}
                </p>
              ) : (
                awaiting.slice(0, 3).map((booking) => (
                  <div className="list-item" key={booking.id}>
                    <div className="list-main">
                      <strong>{booking.requestTitle}</strong>
                      <span>{booking.customerName} · {formatDate(booking.scheduledDate, locale)} · {formatTime(booking.scheduledTime, locale)}</span>
                    </div>
                    <Link to="/worker/jobs" className="btn btn-primary btn-sm">{t('overview.respond')}</Link>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>{t('overview.standing')}</h2></div>
            <div className="card-body">
              <dl className="detail-list">
                <div className="detail-row"><dt>{t('overview.rating')}</dt><dd>{Number(profile?.averageRating || 0).toFixed(1)} / 5</dd></div>
                <div className="detail-row"><dt>{t('overview.reviews')}</dt><dd>{profile?.totalReviews || 0}</dd></div>
                <div className="detail-row"><dt>{t('overview.quotationsSent')}</dt><dd>{dashboard.sentQuotations ?? 0}</dd></div>
                <div className="detail-row"><dt>{t('overview.accepted')}</dt><dd>{dashboard.acceptedQuotations ?? 0}</dd></div>
              </dl>
              <p className="muted small mt-2 mb-0">
                {t('overview.ratingNote')}
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>{t('overview.activeWork')}</h2>
              <Link to="/worker/jobs" className="link-more">{t('nav.jobs')}</Link>
            </div>
            <div className="card-body">
              {activeJobs.length === 0 ? (
                <p className="muted small mb-0">{t('overview.noActive')}</p>
              ) : (
                <div className="stack">
                  {activeJobs.slice(0, 3).map((booking) => (
                    <div key={booking.id}>
                      <div className="small strong">{booking.requestTitle}</div>
                      <div className="muted small">
                        {booking.customerName} · {formatDate(booking.scheduledDate, locale)} · <StatusBadge status={booking.status} label={workerStatusLabel(t, booking.status)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {outlet?.unread > 0 ? (
                <p className="small muted mt-2 mb-0">{t('overview.unread', { count: outlet.unread })}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
