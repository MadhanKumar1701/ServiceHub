import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatBudget, formatDate, formatTime } from '../../utils/format.js';
import { useWorkerLanguage, workerStatusLabel } from '../../context/WorkerLanguageContext.jsx';

const TABS = [
  { id: 'ALL', labelKey: 'requests.tabAll' },
  { id: 'UNQUOTED', labelKey: 'requests.tabUnquoted' },
  { id: 'QUOTED', labelKey: 'requests.tabQuoted' },
  { id: 'CLOSED', labelKey: 'requests.tabClosed' },
];

export default function WorkerRequests() {
  const { t, locale } = useWorkerLanguage();
  const { data, loading, error } = useApi(() => api.get('/requests/inbox').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');

  const requests = data || [];
  const visible = useMemo(() => {
    const text = search.trim().toLowerCase();
    return requests.filter((request) => {
      const open = ['OPEN', 'QUOTATIONS_RECEIVED'].includes(request.status);
      const match =
        tab === 'ALL' ||
        (tab === 'UNQUOTED' && open && !request.myQuotationStatus) ||
        (tab === 'QUOTED' && Boolean(request.myQuotationStatus)) ||
        (tab === 'CLOSED' && ['QUOTATION_SELECTED', 'BOOKED', 'COMPLETED', 'CANCELLED'].includes(request.status));
      const textMatch = !text ||
        request.title.toLowerCase().includes(text) ||
        request.categoryName.toLowerCase().includes(text) ||
        request.city.toLowerCase().includes(text);
      return match && textMatch;
    });
  }, [requests, tab, search]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('requests.title')}</h1>
          <p className="page-sub">{t('requests.subtitle')}</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="tabs" style={{ marginBottom: 0 }}>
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
        <div className="search-inline">
          <i className="bi bi-search" />
          <input placeholder={t('requests.searchPlaceholder')} value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      {loading ? (
        <Loader label={t('requests.loading')} />
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-inbox"
            title={requests.length ? t('requests.noViewTitle') : t('requests.noMatchesTitle')}
            message={
              requests.length
                ? t('requests.tryFilter')
                : t('requests.noMatchesMessage')
            }
            action={<Link to="/worker/availability" className="btn btn-outline btn-sm">{t('requests.manageAreas')}</Link>}
          />
        </div>
      ) : (
        <div className="grid grid-2">
          {visible.map((request) => (
            <article className="card card-pad" key={request.id}>
              <div className="flex-between">
                <div>
                  <div className="muted small">{request.categoryName} · {request.city}</div>
                  <h3 style={{ margin: '4px 0 6px' }}>{request.title}</h3>
                </div>
                {request.myQuotationStatus ? (
                  <StatusBadge status={request.myQuotationStatus} label={workerStatusLabel(t, request.myQuotationStatus)} />
                ) : (
                  <StatusBadge status={request.status} label={workerStatusLabel(t, request.status)} />
                )}
              </div>
              <p className="muted small">{request.description}</p>
              <div className="quote-points">
                <span><i className="bi bi-calendar" /> {formatDate(request.preferredDate, locale)}</span>
                <span><i className="bi bi-clock" /> {formatTime(request.preferredTime, locale)}</span>
                <span><i className="bi bi-hourglass" /> {request.durationHours} {t('common.hourShort')}</span>
                <span><i className="bi bi-wallet2" /> {formatBudget(request.budget, { locale, emptyLabel: t('common.noBudget') })}</span>
              </div>
              <div className="flex-between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <span className="small muted">
                  {t('requests.quotesSoFar', { count: request.quotationCount })}
                </span>
                <Link to={`/worker/requests/${request.id}`} className="btn btn-outline btn-sm">
                  {request.myQuotationStatus ? t('requests.viewMyQuote') : t('requests.viewAndQuote')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
