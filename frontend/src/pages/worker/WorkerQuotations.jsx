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
import { useWorkerLanguage, workerPricingLabel, workerStatusLabel } from '../../context/WorkerLanguageContext.jsx';

const TABS = [
  { id: 'ALL', labelKey: 'quotations.tabAll' },
  { id: 'PENDING', labelKey: 'quotations.tabPending' },
  { id: 'ACCEPTED', labelKey: 'quotations.tabAccepted' },
  { id: 'CLOSED', labelKey: 'quotations.tabClosed' },
];

export default function WorkerQuotations() {
  const { t, locale } = useWorkerLanguage();
  const { data, loading, error, reload } = useApi(() => api.get('/quotations/my').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const toast = useToast();

  const quotations = data || [];
  const visible = useMemo(() => {
    if (tab === 'ALL') return quotations;
    if (tab === 'CLOSED') return quotations.filter((q) => ['CLOSED', 'REJECTED', 'EXPIRED'].includes(q.status));
    return quotations.filter((q) => q.status === tab);
  }, [quotations, tab]);

  const withdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await api.delete(`/quotations/${withdrawTarget.id}`);
      toast.success(t('quotations.withdrawn'));
      setWithdrawTarget(null);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, t('quotations.withdrawError')));
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('quotations.title')}</h1>
          <p className="page-sub">{t('quotations.subtitle')}</p>
        </div>
        <div className="page-actions">
          <Link to="/worker/requests" className="btn btn-outline btn-sm">{t('quotations.incoming')}</Link>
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
        <Loader label={t('quotations.loading')} />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-receipt"
            title={quotations.length ? t('quotations.noState') : t('quotations.noQuotes')}
            message={t('quotations.noQuotesMessage')}
            action={<Link to="/worker/requests" className="btn btn-primary btn-sm">{t('quotations.browse')}</Link>}
          />
        </div>
      ) : (
        <div className="grid grid-2">
          {visible.map((quotation) => (
            <article className={`quote-card ${quotation.status === 'ACCEPTED' ? 'accepted' : ''}`} key={quotation.id}>
              <div className="flex-between">
                <div>
                  <div className="muted small">{quotation.requestCity}</div>
                  <h3 style={{ margin: '3px 0 4px' }}>{quotation.requestTitle}</h3>
                  <div className="muted small">{t('quotations.sent', { date: formatDate(quotation.createdAt?.slice(0, 10), locale) })}</div>
                </div>
                <StatusBadge status={quotation.status} label={workerStatusLabel(t, quotation.status)} />
              </div>

              <div className="quote-price mt-2">
                {formatCurrency(quotation.estimatedTotal, locale)}
                <div><small>{workerPricingLabel(t, quotation.pricingType)} · {formatCurrency(quotation.amount, locale)} {t('quotations.base')} · {quotation.estimatedHours} {t('common.hourShort')}</small></div>
              </div>

              <div className="quote-points mt-2">
                <span><i className="bi bi-calendar" /> {formatDate(quotation.availableDate, locale)}</span>
                {quotation.availableTime ? <span><i className="bi bi-clock" /> {formatTime(quotation.availableTime, locale)}</span> : null}
                {quotation.validUntil ? <span><i className="bi bi-hourglass" /> {t('quotations.validTo', { date: formatDate(quotation.validUntil, locale) })}</span> : null}
              </div>

              {quotation.notes ? <div className="quote-notes">{quotation.notes}</div> : null}

              <div className="flex-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <Link to={`/worker/requests/${quotation.requestId}`} className="link-more">{t('quotations.viewRequest')}</Link>
                {quotation.status === 'PENDING' ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWithdrawTarget(quotation)}>
                    {t('quotations.withdraw')}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {withdrawTarget ? (
        <Modal
          title={t('quotations.withdrawTitle')}
          onClose={() => setWithdrawTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setWithdrawTarget(null)}>{t('quotations.keep')}</button>
              <button type="button" className="btn btn-danger" onClick={withdraw} disabled={withdrawing}>
                {withdrawing ? t('quotations.withdrawing') : t('quotations.withdraw')}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            {t('quotations.withdrawBody', { title: withdrawTarget.requestTitle })}
          </p>
        </Modal>
      ) : null}
    </>
  );
}
