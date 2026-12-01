import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { apiMessage, fieldErrors } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Modal from '../../components/Modal.jsx';
import { formatBudget, formatCurrency, formatDate, formatTime, todayISO } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  useWorkerLanguage,
  workerPricingLabel,
  workerStatusLabel,
  workerUrgencyLabel,
} from '../../context/WorkerLanguageContext.jsx';

export default function WorkerRequestDetail() {
  const { id } = useParams();
  const { t, locale } = useWorkerLanguage();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([api.get(`/requests/${id}`), api.get('/quotations/my')]).then(([request, quotations]) => ({
        request: request.data,
        quotation: quotations.data.find((quotationItem) => quotationItem.requestId === Number(id)) || null,
      })),
    [id],
  );

  const [form, setForm] = useState({
    amount: '',
    pricingType: 'FIXED',
    estimatedHours: '1',
    estimatedTotal: '',
    availableDate: '',
    availableTime: '',
    notes: '',
    validUntil: '',
  });
  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  useEffect(() => {
    if (!data) return;
    const { request, quotation } = data;
    if (quotation) {
      setForm({
        amount: quotation.amount ?? '',
        pricingType: quotation.pricingType || 'FIXED',
        estimatedHours: quotation.estimatedHours ?? request.durationHours,
        estimatedTotal: quotation.estimatedTotal ?? '',
        availableDate: quotation.availableDate || '',
        availableTime: quotation.availableTime || '',
        notes: quotation.notes || '',
        validUntil: quotation.validUntil || '',
      });
    } else {
      setForm({
        amount: '',
        pricingType: 'FIXED',
        estimatedHours: request.durationHours ?? 1,
        estimatedTotal: '',
        availableDate: request.preferredDate || '',
        availableTime: request.preferredTime || '',
        notes: '',
        validUntil: '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.request?.id, data?.quotation?.id]);

  if (loading) return <Loader label={t('requestDetail.loading')} />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const request = data.request;
  const quotation = data.quotation;
  const openForQuotes = ['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.status);
  const canEdit = !quotation ? openForQuotes : quotation.status === 'PENDING' && openForQuotes;

  const change = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setErrorMessage('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.amount || Number(form.amount) <= 0) next.amount = t('requestDetail.amountError');
    if (!form.estimatedHours || Number(form.estimatedHours) < 1) next.estimatedHours = t('requestDetail.hoursError');
    if (form.validUntil && form.validUntil < todayISO()) next.validUntil = t('requestDetail.validityError');
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setErrorMessage('');
    const payload = {
      amount: Number(form.amount),
      pricingType: form.pricingType,
      estimatedHours: Number(form.estimatedHours),
      estimatedTotal: form.estimatedTotal === '' ? null : Number(form.estimatedTotal),
      availableDate: form.availableDate || null,
      availableTime: form.availableTime || null,
      notes: form.notes.trim() || null,
      validUntil: form.validUntil || null,
    };
    try {
      if (quotation) {
        await api.put(`/quotations/${quotation.id}`, payload);
        toast.success(t('requestDetail.updated'));
      } else {
        await api.post('/quotations', { ...payload, requestId: request.id });
        toast.success(t('requestDetail.submitted'));
      }
      await reload();
    } catch (err) {
      setErrors(fieldErrors(err));
      setErrorMessage(apiMessage(err, t('requestDetail.saveError')));
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    setWithdrawing(true);
    try {
      await api.delete(`/quotations/${quotation.id}`);
      toast.success(t('requestDetail.withdrawn'));
      setShowWithdraw(false);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, t('requestDetail.withdrawError')));
    } finally {
      setWithdrawing(false);
    }
  };

  const estimatedPreview = (() => {
    const amount = Number(form.amount || 0);
    const hours = Math.max(1, Number(form.estimatedHours || 0));
    if (!amount) return null;
    if (form.pricingType === 'HOURLY') return amount * hours;
    if (form.pricingType === 'DAILY') return amount * Math.max(1, Math.ceil(hours / 8));
    return amount;
  })();

  return (
    <>
      <div className="page-head">
        <div>
          <Link to="/worker/requests" className="link-more">← {t('requestDetail.backToRequests')}</Link>
          <h1 className="page-title" style={{ marginTop: 6 }}>{request.title}</h1>
          <p className="page-sub">{request.categoryName} · {request.city} · {t('requestDetail.postedOn', { date: formatDate(request.createdAt?.slice(0, 10), locale) })}</p>
        </div>
        <StatusBadge status={request.status} label={workerStatusLabel(t, request.status)} />
      </div>

      <div className="grid grid-sidebar">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>{t('requestDetail.jobDetails')}</h2></div>
            <div className="card-body">
              <p>{request.description}</p>
              <dl className="detail-list">
                <div className="detail-row"><dt>{t('common.customer')}</dt><dd>{request.customerName}</dd></div>
                <div className="detail-row">
                  <dt>{t('common.contact')}</dt>
                  <dd>{request.customerPhone || t('requestDetail.contactAfterBooking')}</dd>
                </div>
                <div className="detail-row">
                  <dt>{t('common.address')}</dt>
                  <dd>
                    {request.addressLine
                      ? `${request.addressLine}, ${[request.area, request.city, request.pincode].filter(Boolean).join(', ')}`
                      : t('requestDetail.addressAfterBooking', { city: request.city })}
                  </dd>
                </div>
                <div className="detail-row"><dt>{t('requestDetail.preferredSlot')}</dt><dd>{formatDate(request.preferredDate, locale)} · {formatTime(request.preferredTime, locale)}</dd></div>
                <div className="detail-row"><dt>{t('requestDetail.duration')}</dt><dd>{request.durationHours} {request.durationHours === 1 ? t('common.hour') : t('common.hours')}</dd></div>
                <div className="detail-row"><dt>{t('requestDetail.budget')}</dt><dd>{formatBudget(request.budget, { locale, emptyLabel: t('common.noBudget') })}</dd></div>
                <div className="detail-row"><dt>{t('requestDetail.urgency')}</dt><dd>{workerUrgencyLabel(t, request.urgency)}</dd></div>
                <div className="detail-row"><dt>{t('requestDetail.quotations')}</dt><dd>{request.quotationCount}</dd></div>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>{quotation ? t('requestDetail.myPrice') : t('requestDetail.sendPrice')}</h2>
              {quotation ? <StatusBadge status={quotation.status} label={workerStatusLabel(t, quotation.status)} /> : null}
            </div>
            <div className="card-body">
              {errorMessage ? <div className="alert alert-error">{errorMessage}</div> : null}

              {quotation && quotation.status !== 'PENDING' ? (
                <div className={`alert ${quotation.status === 'ACCEPTED' ? 'alert-success' : 'alert-info'}`}>
                  {t('requestDetail.cannotEdit')}
                </div>
              ) : null}

              {!openForQuotes ? (
                <div className="alert alert-info">
                  {t('requestDetail.closedForQuotes')}
                </div>
              ) : null}

              {canEdit ? (
                <form onSubmit={submit} noValidate>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="q-amount">{t('requestDetail.amountLabel')}</label>
                      <input id="q-amount" type="number" min="1" step="1" value={form.amount} onChange={(e) => change('amount', e.target.value)} />
                      {errors.amount ? <span className="field-error">{errors.amount}</span> : null}
                    </div>
                    <div className="field">
                      <label htmlFor="q-pricing">{t('requestDetail.pricingType')}</label>
                      <select id="q-pricing" value={form.pricingType} onChange={(e) => change('pricingType', e.target.value)}>
                        <option value="FIXED">{workerPricingLabel(t, 'FIXED')}</option>
                        <option value="HOURLY">{workerPricingLabel(t, 'HOURLY')}</option>
                        <option value="DAILY">{workerPricingLabel(t, 'DAILY')}</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="q-hours">{t('requestDetail.estimatedHours')}</label>
                      <input id="q-hours" type="number" min="1" max="24" value={form.estimatedHours} onChange={(e) => change('estimatedHours', e.target.value)} />
                      {errors.estimatedHours ? <span className="field-error">{errors.estimatedHours}</span> : null}
                    </div>
                    <div className="field">
                      <label htmlFor="q-total">{t('requestDetail.estimatedTotal')}</label>
                      <input id="q-total" type="number" min="1" step="1" value={form.estimatedTotal} onChange={(e) => change('estimatedTotal', e.target.value)} placeholder={estimatedPreview ? String(estimatedPreview) : '—'} />
                      <span className="hint">
                        {estimatedPreview ? t('requestDetail.calculatedPreview', { amount: formatCurrency(estimatedPreview, locale) }) : t('requestDetail.leaveBlank')}
                      </span>
                    </div>
                    <div className="field">
                      <label htmlFor="q-date">{t('requestDetail.availableDate')}</label>
                      <input id="q-date" type="date" min={todayISO()} value={form.availableDate} onChange={(e) => change('availableDate', e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="q-time">{t('requestDetail.availableTime')}</label>
                      <input id="q-time" type="time" value={form.availableTime} onChange={(e) => change('availableTime', e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="q-valid">{t('requestDetail.validUntil')}</label>
                      <input id="q-valid" type="date" min={todayISO()} value={form.validUntil} onChange={(e) => change('validUntil', e.target.value)} />
                      {errors.validUntil ? <span className="field-error">{errors.validUntil}</span> : null}
                    </div>
                    <div className="field">
                      <label>{t('requestDetail.quotationTotal')}</label>
                      <div className="role-note">
                        {formatCurrency(quotation?.estimatedTotal ?? estimatedPreview ?? 0, locale)}
                        {' '}{t(Number(form.estimatedHours) === 1 ? 'requestDetail.forHour' : 'requestDetail.forHours', { hours: form.estimatedHours || 0 })}
                      </div>
                    </div>
                    <div className="field span-2">
                      <label htmlFor="q-notes">{t('requestDetail.notes')}</label>
                      <textarea id="q-notes" maxLength={1000} value={form.notes} onChange={(e) => change('notes', e.target.value)} placeholder={t('requestDetail.notesPlaceholder')} />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? t('common.saving') : quotation ? t('requestDetail.update') : t('requestDetail.send')}
                    </button>
                    {quotation && quotation.status === 'PENDING' ? (
                      <button type="button" className="btn btn-ghost" onClick={() => setShowWithdraw(true)}>
                        {t('requestDetail.withdraw')}
                      </button>
                    ) : null}
                  </div>
                  <p className="hint mt-2">{t('requestDetail.oneQuote')}</p>
                </form>
              ) : quotation ? (
                <dl className="detail-list">
                  <div className="detail-row"><dt>{t('requestDetail.amountLabel')}</dt><dd>{formatCurrency(quotation.amount, locale)}</dd></div>
                  <div className="detail-row"><dt>{t('requestDetail.pricingType')}</dt><dd>{workerPricingLabel(t, quotation.pricingType)}</dd></div>
                  <div className="detail-row"><dt>{t('requestDetail.estimatedTotal')}</dt><dd>{formatCurrency(quotation.estimatedTotal, locale)}</dd></div>
                  <div className="detail-row"><dt>{t('requestDetail.availableDate')}</dt><dd>{formatDate(quotation.availableDate, locale)} {formatTime(quotation.availableTime, locale)}</dd></div>
                  {quotation.notes ? <div className="detail-row"><dt>{t('requestDetail.notes')}</dt><dd>{quotation.notes}</dd></div> : null}
                </dl>
              ) : (
                <p className="muted small mb-0">{t('requestDetail.cannotQuote')}</p>
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>{t('requestDetail.howWorks')}</h2></div>
            <div className="card-body">
              <ol className="small muted" style={{ paddingLeft: 18, margin: 0 }}>
                <li>{t('requestDetail.step1')}</li>
                <li>{t('requestDetail.step2')}</li>
                <li>{t('requestDetail.step3')}</li>
                <li>{t('requestDetail.step4')}</li>
              </ol>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h2>{t('common.customer')}</h2></div>
            <div className="card-body">
              <div className="strong">{request.customerName}</div>
              {request.customerPhone ? (
                <>
                  <div className="muted small">{request.customerPhone}</div>
                  <div className="muted small mt-1">{request.addressLine}</div>
                  <div className="muted small">{[request.area, request.city, request.pincode].filter(Boolean).join(', ')}</div>
                </>
              ) : (
                <div className="muted small mt-1">
                  {t('requestDetail.contactAfterBooking')}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showWithdraw ? (
        <Modal
          title={t('requestDetail.withdrawTitle')}
          onClose={() => setShowWithdraw(false)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setShowWithdraw(false)}>{t('requestDetail.keep')}</button>
              <button type="button" className="btn btn-danger" onClick={withdraw} disabled={withdrawing}>
                {withdrawing ? t('requestDetail.withdrawing') : t('requestDetail.withdraw')}
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>
            {t('requestDetail.withdrawBody')}
          </p>
        </Modal>
      ) : null}
    </>
  );
}
