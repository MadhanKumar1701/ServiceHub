import { useMemo, useState } from 'react';
import api, { apiMessage } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import RatingStars from '../../components/RatingStars.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, initials } from '../../utils/format.js';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending approval' },
  { id: 'APPROVED', label: 'Approved' },
];

export default function AdminWorkers() {
  const { data, loading, error, reload } = useApi(() => api.get('/admin/workers').then((r) => r.data), []);
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();

  const workers = data || [];
  const visible = useMemo(() => {
    const text = search.trim().toLowerCase();
    return workers.filter((worker) => {
      const stateMatch =
        tab === 'ALL' ||
        (tab === 'PENDING' && !worker.approved) ||
        (tab === 'APPROVED' && worker.approved);
      const textMatch = !text ||
        worker.fullName.toLowerCase().includes(text) ||
        worker.email.toLowerCase().includes(text) ||
        (worker.city || '').toLowerCase().includes(text) ||
        worker.categoryName.toLowerCase().includes(text);
      return stateMatch && textMatch;
    });
  }, [workers, tab, search]);

  const setApproval = async (worker, approved) => {
    setBusyId(worker.workerProfileId);
    try {
      await api.put(`/admin/workers/${worker.workerProfileId}/approval`, null, { params: { approved } });
      toast.success(approved ? `${worker.fullName} approved.` : `${worker.fullName} suspended.`);
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Could not update this worker.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Workers</h1>
          <p className="page-sub">Approve legitimate profiles or suspend accounts that should not receive work.</p>
        </div>
        <div className="search-inline">
          <i className="bi bi-search" />
          <input placeholder="Search workers" value={search} onChange={(event) => setSearch(event.target.value)} />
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
            {item.label}
          </button>
        ))}
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading workers…" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="bi-person-badge"
            title={workers.length ? 'No workers in this view' : 'No workers registered'}
            message={workers.length ? 'Try another filter or search.' : 'Worker profiles appear here after registration.'}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Trade</th>
                  <th>Location</th>
                  <th>Rating</th>
                  <th>Availability</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((worker) => (
                  <tr key={worker.workerProfileId}>
                    <td>
                      <div className="flex" style={{ gap: 10 }}>
                        <span className="avatar avatar-sm">{initials(worker.fullName)}</span>
                        <div>
                          <div className="cell-main">{worker.fullName}</div>
                          <div className="cell-sub">{worker.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{worker.occupation}</div>
                      <div className="cell-sub">{worker.categoryName} · {worker.experienceYears} yrs</div>
                    </td>
                    <td>{worker.city || '—'}</td>
                    <td>
                      <div><RatingStars value={worker.averageRating} /></div>
                      <div className="cell-sub">{worker.totalReviews} review(s)</div>
                    </td>
                    <td>
                      <div>{worker.available ? 'Available' : 'Unavailable'}</div>
                      <div className="cell-sub">{worker.hourlyRate ? `${formatCurrency(worker.hourlyRate)}/hr` : 'No rate set'}</div>
                    </td>
                    <td>
                      <span className={`badge ${worker.approved ? 'badge-success' : 'badge-warn'}`}>
                        {worker.approved ? 'Approved' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {worker.approved ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyId === worker.workerProfileId}
                            onClick={() => setApproval(worker, false)}
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === worker.workerProfileId}
                            onClick={() => setApproval(worker, true)}
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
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
