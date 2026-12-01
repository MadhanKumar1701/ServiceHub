import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { apiMessage, fieldErrors } from '../services/api.js';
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
  categoryId: '',
  occupation: '',
  skills: '',
  experienceYears: '',
  description: '',
  hourlyRate: '',
  dailyRate: '',
  workingDays: '',
  languages: '',
  availableFrom: '08:00',
  availableTo: '18:00',
  profilePhotoUrl: '',
};

const emptyArea = () => ({ city: '', area: '', pincode: '' });

export default function SignupWorker() {
  const { registerWorker } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [areas, setAreas] = useState([emptyArea()]);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    api.get('/categories')
      .then(({ data }) => {
        if (!active) return;
        setCategories(data);
        setForm((current) => ({ ...current, categoryId: current.categoryId || data[0]?.id || '' }));
      })
      .catch((err) => active && setError(apiMessage(err, 'Could not load service categories.')));
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setError('');
  };

  const updateArea = (index, field, value) => {
    setAreas((current) => current.map((area, i) => (i === index ? { ...area, [field]: value } : area)));
  };

  const addArea = () => {
    setAreas((current) => [...current, emptyArea()]);
  };

  const removeArea = (index) => {
    setAreas((current) => (current.length === 1 ? current : current.filter((_, i) => i !== index)));
  };

  const validate = () => {
    const next = {};
    ['firstName', 'lastName', 'email', 'phone', 'password', 'confirmPassword', 'city', 'state',
      'pincode', 'categoryId', 'occupation', 'experienceYears'].forEach((field) => {
      if (!String(form[field]).trim()) next[field] = 'This field is required.';
    });
    if (form.phone && !/^[0-9]{10}$/.test(form.phone.trim())) next.phone = 'Enter a 10-digit phone number.';
    if (form.pincode && !/^[0-9]{6}$/.test(form.pincode.trim())) next.pincode = 'Enter a 6-digit PIN code.';
    if (form.password && form.password.length < 8) next.password = 'Use at least 8 characters.';
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    const areaProblem = areas.some((area) => !area.city.trim() && !form.city.trim());
    if (areaProblem) {
      setError('Add a base city or a city for every service area.');
      return false;
    }
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      await registerWorker({
        ...form,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        addressLine: form.addressLine.trim(),
        area: form.area.trim(),
        town: form.town.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        occupation: form.occupation.trim(),
        categoryId: Number(form.categoryId),
        experienceYears: Number(form.experienceYears),
        hourlyRate: form.hourlyRate === '' ? null : Number(form.hourlyRate),
        dailyRate: form.dailyRate === '' ? null : Number(form.dailyRate),
        serviceAreas: areas.map((area) => ({
          city: area.city.trim() || form.city.trim(),
          area: area.area.trim() || form.area.trim(),
          pincode: area.pincode.trim() || form.pincode.trim(),
        })),
        profilePhotoUrl: form.profilePhotoUrl || null,
      });
      toast.success('Worker profile created. An admin must approve it before customers can see it.');
      navigate('/worker', { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(apiMessage(err, 'Could not create your worker profile.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <Navbar />
      <div className="auth-page" style={{ minHeight: 'calc(100vh - 76px)' }}>
        <aside className="auth-aside">
          <span className="eyebrow">Worker account</span>
          <div className="auth-quote">
            <h2>Receive work you can actually take.</h2>
            <p>
              Your category and service areas decide which requests reach you. No unrelated jobs,
              no guesswork — quote only for work in your trade and your area.
            </p>
            <div className="auth-points">
              <div><i className="bi bi-check2-circle" /> One quotation per request</div>
              <div><i className="bi bi-check2-circle" /> Work across several cities and PIN codes</div>
              <div><i className="bi bi-check2-circle" /> Ratings only from completed bookings</div>
            </div>
          </div>
          <p className="small" style={{ color: 'rgba(255,255,255,0.5)', margin: 0 }}>
            You can update your availability and service areas at any time.
          </p>
        </aside>

        <section className="auth-panel">
          <div className="auth-wrap">
            <Link to="/" className="brand auth-mobile-brand">
              <span className="brand-mark">S</span>
              <span className="brand-text">Service<span>Hub</span></span>
            </Link>

            <div className="auth-head">
              <h1>Create a worker profile</h1>
              <p>Tell customers what you do and where you work.</p>
            </div>

            <div className="role-tabs">
              <Link to="/signup/customer">I need a service</Link>
              <Link to="/signup/worker" className="active">I provide services</Link>
            </div>

            {error ? <div className="alert alert-error">{error}</div> : null}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="form-section-title">Personal details</div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="w-first">First name</label>
                  <input id="w-first" name="firstName" value={form.firstName} onChange={handleChange} />
                  {errors.firstName ? <span className="field-error">{errors.firstName}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-last">Last name</label>
                  <input id="w-last" name="lastName" value={form.lastName} onChange={handleChange} />
                  {errors.lastName ? <span className="field-error">{errors.lastName}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-email">Email</label>
                  <input id="w-email" name="email" type="email" value={form.email} onChange={handleChange} />
                  {errors.email ? <span className="field-error">{errors.email}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-phone">Phone</label>
                  <input id="w-phone" name="phone" inputMode="numeric" maxLength={10} value={form.phone} onChange={handleChange} />
                  {errors.phone ? <span className="field-error">{errors.phone}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-password">Password</label>
                  <div className="password-wrap">
                    <input id="w-password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={handleChange} />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label="Toggle password visibility">
                      <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>
                  {errors.password ? <span className="field-error">{errors.password}</span> : <span className="hint">At least 8 characters.</span>}
                </div>
                <div className="field">
                  <label htmlFor="w-confirm">Confirm password</label>
                  <input id="w-confirm" name="confirmPassword" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={handleChange} />
                  {errors.confirmPassword ? <span className="field-error">{errors.confirmPassword}</span> : null}
                </div>
              </div>

              <div className="form-section-title">Your base location</div>
              <p className="hint" style={{ marginTop: '-4px', marginBottom: '10px' }}>
                Your account address. Service areas below decide which jobs reach you.
              </p>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="w-address">Address</label>
                  <input id="w-address" name="addressLine" value={form.addressLine} onChange={handleChange} autoComplete="street-address" />
                  {errors.addressLine ? <span className="field-error">{errors.addressLine}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-area">Area / locality</label>
                  <input id="w-area" name="area" value={form.area} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="w-town">Village / town</label>
                  <input id="w-town" name="town" value={form.town} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="w-city">City</label>
                  <input id="w-city" name="city" value={form.city} onChange={handleChange} autoComplete="address-level2" />
                  {errors.city ? <span className="field-error">{errors.city}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-state">State</label>
                  <input id="w-state" name="state" value={form.state} onChange={handleChange} autoComplete="address-level1" />
                  {errors.state ? <span className="field-error">{errors.state}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-pin">PIN code</label>
                  <input id="w-pin" name="pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={handleChange} autoComplete="postal-code" />
                  {errors.pincode ? <span className="field-error">{errors.pincode}</span> : null}
                </div>
              </div>

              <div className="form-section-title">Your trade</div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="w-category">Primary category</label>
                  <select id="w-category" name="categoryId" value={form.categoryId} onChange={handleChange}>
                    <option value="">Select a category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                  {errors.categoryId ? <span className="field-error">{errors.categoryId}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-occupation">Occupation</label>
                  <input id="w-occupation" name="occupation" placeholder="e.g. Deep cleaning specialist" value={form.occupation} onChange={handleChange} />
                  {errors.occupation ? <span className="field-error">{errors.occupation}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-experience">Experience (years)</label>
                  <input id="w-experience" name="experienceYears" type="number" min="0" max="60" value={form.experienceYears} onChange={handleChange} />
                  {errors.experienceYears ? <span className="field-error">{errors.experienceYears}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="w-languages">Languages</label>
                  <input id="w-languages" name="languages" placeholder="Tamil, English" value={form.languages} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="w-hourly">Hourly rate (₹)</label>
                  <input id="w-hourly" name="hourlyRate" type="number" min="0" step="1" value={form.hourlyRate} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="w-daily">Daily rate (₹)</label>
                  <input id="w-daily" name="dailyRate" type="number" min="0" step="1" value={form.dailyRate} onChange={handleChange} />
                </div>
                <div className="field span-2">
                  <label htmlFor="w-skills">Additional skills</label>
                  <input id="w-skills" name="skills" placeholder="Kitchen deep cleaning, sofa shampooing" value={form.skills} onChange={handleChange} />
                </div>
                <div className="field span-2">
                  <label htmlFor="w-description">Professional description</label>
                  <textarea id="w-description" name="description" placeholder="Describe your experience, tools you bring and how you work." value={form.description} onChange={handleChange} />
                </div>
                <div className="field">
                  <label htmlFor="w-days">Working days</label>
                  <input id="w-days" name="workingDays" placeholder="Mon,Tue,Wed,Thu,Fri" value={form.workingDays} onChange={handleChange} />
                </div>
                <div className="field">
                  <label>Working hours</label>
                  <div className="flex">
                    <input name="availableFrom" type="time" value={form.availableFrom} onChange={handleChange} />
                    <span className="muted">to</span>
                    <input name="availableTo" type="time" value={form.availableTo} onChange={handleChange} />
                  </div>
                </div>
              </div>

              <div className="form-section-title">Where do you work?</div>
              <p className="hint" style={{ marginTop: '-4px', marginBottom: '10px' }}>
                Add every city or PIN code you can travel to. Leave the city blank to use your base location.
              </p>
              {areas.map((area, index) => (
                <div className="area-row" key={`area-${index}`}>
                  <input
                    placeholder="City / town / village"
                    value={area.city}
                    onChange={(event) => updateArea(index, 'city', event.target.value)}
                    aria-label={`Service area ${index + 1} city`}
                  />
                  <input
                    placeholder="Area (optional)"
                    value={area.area}
                    onChange={(event) => updateArea(index, 'area', event.target.value)}
                    aria-label={`Service area ${index + 1} locality`}
                  />
                  <input
                    placeholder="PIN code"
                    inputMode="numeric"
                    maxLength={6}
                    value={area.pincode}
                    onChange={(event) => updateArea(index, 'pincode', event.target.value)}
                    aria-label={`Service area ${index + 1} PIN code`}
                  />
                  <button
                    type="button"
                    className="icon-button area-remove"
                    onClick={() => removeArea(index)}
                    disabled={areas.length === 1}
                    aria-label="Remove service area"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-outline btn-sm" onClick={addArea}>
                <i className="bi bi-plus" /> Add another area
              </button>

              <div className="form-actions mt-3">
                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? 'Creating profile…' : 'Create worker profile'}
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
