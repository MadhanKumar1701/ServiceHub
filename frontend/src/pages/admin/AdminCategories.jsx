import { useState } from 'react';
import api, { apiMessage, fieldErrors } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Modal from '../../components/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const EMPTY = { name: '', description: '', icon: 'bi-tools', active: true };

export default function AdminCategories() {
  const { data, loading, error, reload } = useApi(() => api.get('/admin/categories').then((r) => r.data), []);
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();

  const openCreate = () => {
    setForm(EMPTY);
    setErrors({});
    setErrorMessage('');
    setEditor({ mode: 'create' });
  };

  const openEdit = (category) => {
    setForm({
      name: category.name,
      description: category.description || '',
      icon: category.icon || 'bi-tools',
      active: category.active,
    });
    setErrors({});
    setErrorMessage('');
    setEditor({ mode: 'edit', category });
  };

  const change = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setErrors({ name: 'Category name is required.' });
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      if (editor.mode === 'create') {
        await api.post('/admin/categories', { ...form, name: form.name.trim() });
        toast.success('Category created.');
      } else {
        await api.put(`/admin/categories/${editor.category.id}`, { ...form, name: form.name.trim() });
        toast.success('Category updated.');
      }
      setEditor(null);
      await reload();
    } catch (err) {
      setErrors(fieldErrors(err));
      setErrorMessage(apiMessage(err, 'Could not save the category.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (category) => {
    setBusyId(category.id);
    try {
      await api.put(`/admin/categories/${category.id}`, {
        name: category.name,
        description: category.description,
        icon: category.icon,
        active: !category.active,
      });
      toast.success(category.active ? 'Category deactivated.' : 'Category activated.');
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, 'Could not update the category.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Service categories</h1>
          <p className="page-sub">Categories drive worker matching. Deactivate instead of deleting to keep history.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <i className="bi bi-plus-lg" /> New category
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="card">
        {loading ? (
          <Loader label="Loading categories…" />
        ) : !data?.length ? (
          <EmptyState icon="bi-tags" title="No categories" message="Create the first service category." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Category</th><th>Description</th><th>Icon</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {data.map((category) => (
                  <tr key={category.id}>
                    <td className="cell-main">{category.name}</td>
                    <td className="cell-sub" style={{ maxWidth: 360 }}>{category.description || '—'}</td>
                    <td><i className={`bi ${category.icon || 'bi-tools'}`} /> <span className="cell-sub">{category.icon}</span></td>
                    <td>
                      <span className={`badge ${category.active ? 'badge-success' : 'badge-muted'}`}>
                        {category.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(category)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={busyId === category.id}
                          onClick={() => toggleActive(category)}
                        >
                          {category.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editor ? (
        <Modal
          title={editor.mode === 'create' ? 'New category' : 'Edit category'}
          onClose={() => setEditor(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" onClick={() => setEditor(null)}>Cancel</button>
              <button type="submit" form="category-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : editor.mode === 'create' ? 'Create category' : 'Save changes'}
              </button>
            </>
          }
        >
          <form id="category-form" onSubmit={submit}>
            {errorMessage ? <div className="alert alert-error">{errorMessage}</div> : null}
            <div className="field">
              <label htmlFor="cat-name">Name</label>
              <input id="cat-name" value={form.name} maxLength={80} onChange={(event) => change('name', event.target.value)} />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}
            </div>
            <div className="field">
              <label htmlFor="cat-desc">Description</label>
              <textarea id="cat-desc" value={form.description} maxLength={300} onChange={(event) => change('description', event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="cat-icon">Bootstrap icon class</label>
              <input id="cat-icon" value={form.icon} maxLength={60} onChange={(event) => change('icon', event.target.value)} placeholder="bi-tools" />
              <span className="hint">Example: bi-stars, bi-lightning-charge, bi-droplet.</span>
            </div>
            <label className="checkbox-row">
              <input type="checkbox" checked={form.active} onChange={(event) => change('active', event.target.checked)} />
              Active (visible to customers and workers)
            </label>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
