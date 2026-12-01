import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiMessage } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import { formatCurrency, formatDate, formatTime } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useWorkerLanguage, workerStatusLabel } from '../../context/WorkerLanguageContext.jsx';

const TABS = [
  { id: 'AWAITING', labelKey: 'jobs.tabAwaiting' },
  { id: 'CONFIRMED', labelKey: 'jobs.tabConfirmed' },
  { id: 'IN_PROGRESS', labelKey: 'jobs.tabInProgress' },
  { id: 'COMPLETED', labelKey: 'jobs.tabCompleted' },
  { id: 'ALL', labelKey: 'jobs.tabAll' },
];

export default function WorkerJobs() {
  const { t, locale } = useWorkerLanguage();
  const { data, loading, error, reload } = useApi(() => api.get('/bookings/my').then((r) => r.data), []);
  const [tab, setTab] = useState('AWAITING');
  const [busyId, setBusyId] = useState(null);
  const [reasonModal, setReasonModal] = useState(null);
  const [reason, setReason] = useState('');
  const toast = useToast();

  const bookings = data || [];
  const visible = useMemo(() => {
    if (tab === 'ALL') return bookings;
    if (tab === 'AWAITING') return bookings.filter((booking) => booking.status === 'AWAITING_WORKER_CONFIRMATION');
    return bookings.filter((booking) => booking.status === tab);
  }, [bookings, tab]);

  const runAction = async (booking, action, body) => {
    setBusyId(booking.id);
    try {
      await api.post(`/bookings/${booking.id}/${action}`, body || {});
      const messages = {
        confirm: t('jobs.confirmToast'),
        start: t('jobs.startToast'),
        complete: t('jobs.completeToast'),
        reject: t('jobs.rejectToast'),
        cancel: t('jobs.cancelToast'),
      };
      toast.success(messages[action]);
      setReasonModal(null);
      setReason('');
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, t('jobs.updateError')));
    } finally {
      setBusyId(null);
    }
  };

  const submitReason = (event) => {
    event.preventDefault();
    if (!reasonModal) return;
    runAction(reasonModal.booking, reasonModal.action, { reason: reason.trim() || null });
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('jobs.title')}</h1>
          <p className="page-sub">{t('jobs.subtitle')}</p>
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
            {t(item.labelKey)}
          </button>
        ))}
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {loading ? (
        <Loader label={t('jobs.loading')} />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-briefcase"
            title={t('jobs.noStage')}
            message={t('jobs.emptyMessage')}
            action={<Link to="/worker/quotations" className="btn btn-outline btn-sm">{t('jobs.viewQuotations')}</Link>}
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
                  <div className="muted small">{t('jobs.customerLine', { name: booking.customerName, phone: booking.customerPhone })}</div>
                </div>
                <StatusBadge status={booking.status} label={workerStatusLabel(t, booking.status)} />
              </div>

              <dl className="detail-list mt-2">
                <div className="detail-row"><dt>{t('jobs.schedule')}</dt><dd>{formatDate(booking.scheduledDate, locale)} · {formatTime(booking.scheduledTime, locale)}</dd></div>
                <div className="detail-row"><dt>{t('jobs.agreedAmount')}</dt><dd>{formatCurrency(booking.amount, locale)}</dd></div>
                <div className="detail-row"><dt>{t('common.address')}</dt><dd>{booking.addressLine}, {[booking.area, booking.pincode].filter(Boolean).join(', ')}</dd></div>
                <div className="detail-row"><dt>{t('jobs.yourActions')}</dt><dd>{booking.status === 'AWAITING_WORKER_CONFIRMATION' ? t('jobs.confirmOrDecline') : t('jobs.seeButtons')}</dd></div>
              </dl>

              {booking.notes ? <div className="quote-notes">{booking.notes}</div> : null}
              {booking.cancellationReason ? (
                <div className="alert alert-error mt-2 mb-0">{t('jobs.reason')}: {booking.cancellationReason}</div>
              ) : null}
              {booking.status === 'COMPLETED' ? (
                <p className="muted small mt-2 mb-0">
                  {booking.hasReview ? t('jobs.reviewed') : t('jobs.waitingReview')}
                </p>
              ) : null}

              <div className="flex-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginTop: 14 }}>
                <Link to={`/worker/requests/${booking.requestId}`} className="link-more">{t('jobs.viewRequest')}</Link>
                <div className="flex" style={{ flexWrap: 'wrap' }}>
                  {booking.status === 'AWAITING_WORKER_CONFIRMATION' ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => { setReason(''); setReasonModal({ booking, action: 'reject' }); }}
                      >
                        {t('jobs.decline')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyId === booking.id}
                        onClick={() => runAction(booking, 'confirm')}
                      >
                        {busyId === booking.id ? t('jobs.confirming') : t('jobs.confirmJob')}
                      </button>
                    </>
                  ) : null}
                  {booking.status === 'CONFIRMED' ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => { setReason(''); setReasonModal({ booking, action: 'cancel' }); }}
                      >
                        {t('jobs.cancel')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyId === booking.id}
                        onClick={() => runAction(booking, 'start')}
                      >
                        {busyId === booking.id ? t('jobs.starting') : t('jobs.startService')}
                      </button>
                    </>
                  ) : null}
                  {booking.status === 'IN_PROGRESS' ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === booking.id}
                      onClick={() => runAction(booking, 'complete')}
                    >
                      {busyId === booking.id ? t('jobs.completing') : t('jobs.markComplete')}
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {reasonModal ? (
        <Modal
          title={reasonModal.action === 'reject' ? t('jobs.declineTitle') : t('jobs.cancelTitle')}
          onClose={() => setReasonModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setReasonModal(null)}>{t('jobs.goBack')}</button>
              <button type="submit" form="reason-form" className="btn btn-danger" disabled={busyId === reasonModal.booking.id}>
                {busyId === reasonModal.booking.id ? t('common.saving') : reasonModal.action === 'reject' ? t('jobs.declineJob') : t('jobs.cancelBooking')}
              </button>
            </>
          }
        >
          <form id="reason-form" onSubmit={submitReason}>
            <p className="muted small">
              {reasonModal.action === 'reject'
                ? t('jobs.declineNote')
                : t('jobs.cancelNote')}
            </p>
            <div className="field">
              <label htmlFor="reason">{t('jobs.reasonOptional')}</label>
              <textarea id="reason" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('jobs.reasonPlaceholder')} />
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
