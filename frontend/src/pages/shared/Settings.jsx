import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { apiMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../utils/format.js';

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
    setErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      setError('Fill in all three password fields.');
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    if (form.newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.put('/auth/me/password', form);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated. Use it the next time you log in.');
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(apiMessage(err, 'Could not change your password.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Account security and session controls.</p>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head"><h2>Change password</h2></div>
          <div className="card-body">
            {error ? <div className="alert alert-error">{error}</div> : null}
            <form onSubmit={submit}>
              <div className="field">
                <label htmlFor="current-password">Current password</label>
                <input id="current-password" name="currentPassword" type={show ? 'text' : 'password'} value={form.currentPassword} onChange={change} autoComplete="current-password" />
                {errors.currentPassword ? <span className="field-error">{errors.currentPassword}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="new-password">New password</label>
                <input id="new-password" name="newPassword" type={show ? 'text' : 'password'} value={form.newPassword} onChange={change} autoComplete="new-password" />
                {errors.newPassword ? <span className="field-error">{errors.newPassword}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="confirm-new">Confirm new password</label>
                <input id="confirm-new" name="confirmPassword" type={show ? 'text' : 'password'} value={form.confirmPassword} onChange={change} autoComplete="new-password" />
              </div>
              <label className="checkbox-row" style={{ marginBottom: 16 }}>
                <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />
                Show passwords while typing
              </label>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>Account</h2></div>
            <div className="card-body">
              <dl className="detail-list">
                <div className="detail-row">
                  <dt>Name</dt>
                  <dd>{user?.fullName}</dd>
                </div>
                <div className="detail-row">
                  <dt>Email</dt>
                  <dd>{user?.email}</dd>
                </div>
                <div className="detail-row">
                  <dt>Role</dt>
                  <dd>{user?.role}</dd>
                </div>
                <div className="detail-row">
                  <dt>Member since</dt>
                  <dd>{formatDate(user?.createdAt?.slice(0, 10))}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h2>Session</h2></div>
            <div className="card-body">
              <p className="muted small">
                Sessions use a signed JWT stored in this browser. Logging out removes the token
                from this device immediately.
              </p>
              <button type="button" className="btn btn-danger" onClick={handleLogout}>
                <i className="bi bi-box-arrow-right" /> Log out of this device
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
