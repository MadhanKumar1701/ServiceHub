import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { Link } from 'react-router-dom';
import { useWorkerLanguage, workerStatusLabel } from '../../context/WorkerLanguageContext.jsx';

export default function WorkerEarnings() {
  const { t, locale } = useWorkerLanguage();
  const { data, loading, error } = useApi(
    () =>
      Promise.all([api.get('/workers/dashboard'), api.get('/bookings/my')]).then(([dashboard, bookings]) => ({
        dashboard: dashboard.data,
        bookings: bookings.data,
      })),
    [],
  );

  if (loading) return <Loader label={t('earnings.loading')} />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const dashboard = data.dashboard;
  const completed = data.bookings.filter((booking) => booking.status === 'COMPLETED');
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = completed.filter((booking) => {
    const date = booking.completedAt ? new Date(booking.completedAt) : null;
    return date && date >= monthStart;
  });
  const monthEarnings = thisMonth.reduce((total, booking) => total + Number(booking.amount || 0), 0);
  const average = completed.length
    ? completed.reduce((total, booking) => total + Number(booking.amount || 0), 0) / completed.length
    : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('earnings.title')}</h1>
          <p className="page-sub">{t('earnings.subtitle')}</p>
        </div>
        <div className="page-actions">
          <Link to="/worker/jobs" className="btn btn-outline btn-sm">{t('earnings.manageJobs')}</Link>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('earnings.totalCompleted')}</span>
            <span className="stat-icon"><i className="bi bi-cash-coin" /></span>
          </div>
          <div className="stat-value" style={{ fontSize: '1.6rem' }}>{formatCurrency(dashboard.completedEarnings, locale)}</div>
          <div className="stat-foot">{t('earnings.acrossAll')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('earnings.thisMonth')}</span>
            <span className="stat-icon"><i className="bi bi-calendar-month" /></span>
          </div>
          <div className="stat-value" style={{ fontSize: '1.6rem' }}>{formatCurrency(monthEarnings, locale)}</div>
          <div className="stat-foot">{t('earnings.jobsCompleted', { count: thisMonth.length })}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('earnings.averageJob')}</span>
            <span className="stat-icon"><i className="bi bi-graph-up" /></span>
          </div>
          <div className="stat-value" style={{ fontSize: '1.6rem' }}>{formatCurrency(average, locale)}</div>
          <div className="stat-foot">{t('earnings.beforeAdjustments')}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">{t('earnings.completedJobs')}</span>
            <span className="stat-icon"><i className="bi bi-check2-all" /></span>
          </div>
          <div className="stat-value">{completed.length}</div>
          <div className="stat-foot">{t('earnings.inProgress', { count: dashboard.inProgressJobs })}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>{t('earnings.completedJobs')}</h2>
          <span className="muted small">{t('earnings.amountsAccepted')}</span>
        </div>
        {completed.length === 0 ? (
          <EmptyState
            icon="bi-cash-coin"
            title={t('earnings.noEarnings')}
            message={t('earnings.noEarningsMessage')}
            action={<Link to="/worker/jobs" className="btn btn-outline btn-sm">{t('earnings.viewJobs')}</Link>}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t('earnings.job')}</th>
                  <th>{t('earnings.customer')}</th>
                  <th>{t('earnings.completed')}</th>
                  <th>{t('earnings.status')}</th>
                  <th style={{ textAlign: 'right' }}>{t('earnings.amount')}</th>
                </tr>
              </thead>
              <tbody>
                {completed.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <div className="cell-main">{booking.requestTitle}</div>
                      <div className="cell-sub">{booking.categoryName} · {booking.city}</div>
                    </td>
                    <td>{booking.customerName}</td>
                    <td>{formatDate(booking.completedAt?.slice(0, 10), locale)}</td>
                    <td><StatusBadge status={booking.status} label={workerStatusLabel(t, booking.status)} /></td>
                    <td style={{ textAlign: 'right' }} className="cell-main">{formatCurrency(booking.amount, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="trust-note mt-3">
        <i className="bi bi-info-circle" />
        <span>{t('earnings.trust')}</span>
      </div>
    </>
  );
}
