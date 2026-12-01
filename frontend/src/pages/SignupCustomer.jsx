import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiMessage, fieldErrors } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';

const EMPTY = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  addressLine: '',
  area: '',
  town: '',
  city: '',
  state: '',
  pincode: '',
};

export default function SignupCustomer() {
  const { registerCustomer } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setError('');
  };

  const validate = () => {
    const next = {};
    ['firstName', 'lastName', 'email', 'phone', 'password', 'confirmPassword', 'city', 'state', 'pincode']
      .forEach((field) => {
        if (!form[field].trim()) next[field] = 'This field is required.';
      });
    if (form.phone && !/^[0-9]{10}$/.test(form.phone.trim())) next.phone = 'Enter a 10-digit phone number.';
    if (form.pincode && !/^[0-9]{6}$/.test(form.pincode.trim())) next.pincode = 'Enter a 6-digit PIN code.';
    if (form.password && form.password.length < 8) next.password = 'Use at least 8 characters.';
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      await registerCustomer({
        ...form,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        pincode: form.pincode.trim(),
      });
      toast.success('Account created. Welcome to ServiceHub.');
      const categoryId = searchParams.get('categoryId');
      navigate(categoryId ? `/customer/requests/new?categoryId=${categoryId}` : '/customer', { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(apiMessage(err, 'Could not create your account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="auth-page" style={{ minHeight: 'calc(100vh - 76px)' }}>
        <aside className="auth-aside">
          <span className="eyebrow">Customer account</span>
          <div className="auth-quote">
            <h2>Tell local professionals what you need.</h2>
            <p>
              One request reaches every matching worker in your area. You compare their quotations
              and choose — no obligation, no calls around town.
            </p>
            <div className="auth-points">
              <div><i className="bi bi-check2-circle" /> Works for cities, towns and villages</div>
              <div><i className="bi bi-check2-circle" /> Choose all matching workers or pick five</div>
              <div><i className="bi bi-check2-circle" /> Compare price, experience and availability</div>
            </div>
          </div>
          <p className="small" style={{ color: 'rgba(255,255,255,0.5)', margin: 0 }}>
            Your address is only shared with workers you send a request to.
          </p>
        </aside>

        <section className="auth-panel">
          <div className="auth-wrap">
            <Link to="/" className="brand auth-mobile-brand">
              <span className="brand-mark">S</span>
              <span className="brand-text">Service<span>Hub</span></span>
            </Link>

            <div className="auth-head">
              <h1>Create your account</h1>
              <p>Free to join. You only post a request when you are ready.</p>
            </div>

            <div className="role-tabs">
              <Link to="/signup/customer" className="active">I need a service</Link>
              <Link to="/signup/worker">I provide services</Link>
            </div>

            {error ? <div className="alert alert-error">{error}</div> : null}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="form-section-title">Personal details</div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="c-first">First name</label>
                  <input id="c-first" name="firstName" value={form.firstName} onChange={handleChange} autoComplete="given-name" />
                  {errors.firstName ? <span className="field-error">{errors.firstName}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-last">Last name</label>
                  <input id="c-last" name="lastName" value={form.lastName} onChange={handleChange} autoComplete="family-name" />
                  {errors.lastName ? <span className="field-error">{errors.lastName}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-email">Email</label>
                  <input id="c-email" name="email" type="email" value={form.email} onChange={handleChange} autoComplete="email" />
                  {errors.email ? <span className="field-error">{errors.email}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-phone">Phone</label>
                  <input id="c-phone" name="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={handleChange} autoComplete="tel" placeholder="10 digits" />
                  {errors.phone ? <span className="field-error">{errors.phone}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-password">Password</label>
                  <div className="password-wrap">
                    <input id="c-password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={handleChange} autoComplete="new-password" />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label="Toggle password visibility">
                      <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>
                  {errors.password ? <span className="field-error">{errors.password}</span> : <span className="hint">At least 8 characters.</span>}
                </div>
                <div className="field">
                  <label htmlFor="c-confirm">Confirm password</label>
                  <input id="c-confirm" name="confirmPassword" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={handleChange} autoComplete="new-password" />
                  {errors.confirmPassword ? <span className="field-error">{errors.confirmPassword}</span> : null}
                </div>
              </div>

              <div className="form-section-title">Where should workers come?</div>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="c-address">Address</label>
                  <input id="c-address" name="addressLine" value={form.addressLine} onChange={handleChange} autoComplete="street-address" />
                  {errors.addressLine ? <span className="field-error">{errors.addressLine}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-area">Area / locality</label>
                  <input id="c-area" name="area" value={form.area} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="c-town">Village / town</label>
                  <input id="c-town" name="town" value={form.town} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="c-city">City</label>
                  <input id="c-city" name="city" value={form.city} onChange={handleChange} autoComplete="address-level2" />
                  {errors.city ? <span className="field-error">{errors.city}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-state">State</label>
                  <input id="c-state" name="state" value={form.state} onChange={handleChange} autoComplete="address-level1" />
                  {errors.state ? <span className="field-error">{errors.state}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="c-pin">PIN code</label>
                  <input id="c-pin" name="pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={handleChange} autoComplete="postal-code" />
                  {errors.pincode ? <span className="field-error">{errors.pincode}</span> : null}
                </div>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? 'Creating account…' : 'Create customer account'}
                </button>
              </div>
              <p className="auth-switch">
                Already registered? <Link to="/login">Log in</Link>
              </p>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
