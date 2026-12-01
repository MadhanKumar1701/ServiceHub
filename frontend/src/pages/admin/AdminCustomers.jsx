import { useMemo, useState } from 'react';
import api from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDate } from '../../utils/format.js';

export default function AdminCustomers() {
  const { data, loading, error } = useApi(() => api.get('/admin/customers').then((r) => r.data), []);
  const [search, setSearch] = useState('');

  const customers = data || [];
  const visible = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return customers;
    return customers.filter((customer) =>
      customer.fullName.toLowerCase().includes(text) ||
      customer.email.toLowerCase().includes(text) ||
      (customer.city || '').toLowerCase().includes(text) ||
      (customer.phone || '').includes(text),
    );
  }, [customers, search]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-sub">Every registered customer account.</p>
        </div>
        <div className="search-inline">
          <i className="bi bi-search" />
          <input placeholder="Search name, email, city or phone" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading customers…" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="bi-people"
            title={customers.length ? 'No customers match your search' : 'No customers registered'}
            message={customers.length ? 'Try a different search term.' : 'Customer accounts appear here after registration.'}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Location</th>
                  <th>Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="cell-main">{customer.fullName}</div>
                      <div className="cell-sub">#{customer.id}</div>
                    </td>
                    <td>
                      <div>{customer.email}</div>
                      <div className="cell-sub">{customer.phone}</div>
                    </td>
                    <td>
                      <div>{customer.city || '—'}</div>
                      <div className="cell-sub">{[customer.area, customer.pincode].filter(Boolean).join(', ')}</div>
                    </td>
                    <td>{formatDate(customer.createdAt?.slice(0, 10))}</td>
                    <td>
                      <span className={`badge ${customer.active ? 'badge-success' : 'badge-danger'}`}>
                        {customer.active ? 'Active' : 'Suspended'}
                      </span>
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
