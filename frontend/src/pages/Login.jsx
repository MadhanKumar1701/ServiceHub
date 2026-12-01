import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiMessage } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';

export default function Login() {
  const { login, isAuthenticated, dashboardPath, user } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate(dashboardPath(), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const handleChange = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const loggedIn = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${loggedIn.firstName}.`);
      const target = location.state?.from?.startsWith(`/${loggedIn.role.toLowerCase()}`)
        ? location.state.from
        : (loggedIn.role === 'WORKER' ? '/worker' : loggedIn.role === 'ADMIN' ? '/admin' : '/customer');
      navigate(target, { replace: true });
    } catch (err) {
      setError(apiMessage(err, 'Unable to log in.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="auth-page" style={{ minHeight: 'calc(100vh - 76px)' }}>
        <aside className="auth-aside">
          <span className="eyebrow">Welcome back</span>
          <div className="auth-quote">
            <h2>Good work starts with a clear request.</h2>
            <p>
              Sign in to manage your requests, quotations, bookings and reviews — or to quote for
              jobs in your own service area.
            </p>
            <div className="auth-points">
              <div><i className="bi bi-check2-circle" /> Role-based dashboards</div>
              <div><i className="bi bi-check2-circle" /> Secure BCrypt + JWT sessions</div>
              <div><i className="bi bi-check2-circle" /> Your data stays yours</div>
            </div>
          </div>
          <p className="small" style={{ color: 'rgba(255,255,255,0.5)', margin: 0 }}>
            ServiceHub · Local workforce discovery
          </p>
        </aside>

        <section className="auth-panel">
          <div className="auth-wrap">
            <Link to="/" className="brand auth-mobile-brand">
              <span className="brand-mark">S</span>
              <span className="brand-text">Service<span>Hub</span></span>
            </Link>

            <div className="auth-head">
              <h1>Log in</h1>
              <p>Use the email address you registered with.</p>
            </div>

            {searchParams.get('expired') ? (
              <div className="alert alert-warn">Your session expired. Please log in again.</div>
            ) : null}
            {error ? <div className="alert alert-error">{error}</div> : null}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Password</label>
                <div className="password-wrap">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Your password"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                  </button>
                </div>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? 'Logging in…' : 'Log in'}
                </button>
              </div>

              <p className="auth-switch">
                New to ServiceHub? <Link to="/signup/customer">Create a customer account</Link>
                {' · '}
                <Link to="/signup/worker">Join as a worker</Link>
              </p>
            </form>

            <p className="small muted center mt-3">
              Admin accounts are provisioned by the project owner — there is no public admin signup.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
