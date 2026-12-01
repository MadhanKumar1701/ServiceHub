import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { apiMessage, fieldErrors } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import { formatCurrency, todayISO } from '../../utils/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const DEFAULT_FORM = {
  categoryId: '',
  title: '',
  description: '',
  addressLine: '',
  area: '',
  city: '',
  pincode: '',
  preferredDate: todayISO(),
  preferredTime: '10:00',
  durationHours: 2,
  budget: '',
  urgency: 'NORMAL',
  imageUrl: '',
  distributionMode: 'ALL_MATCHING',
};

export default function CreateRequest() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const categories = useApi(() => api.get('/categories').then((r) => r.data), []);
  const [form, setForm] = useState({
    ...DEFAULT_FORM,
    categoryId: searchParams.get('categoryId') || '',
    city: searchParams.get('city') || user?.city || '',
    pincode: searchParams.get('pincode') || user?.pincode || '',
    addressLine: user?.addressLine || '',
    area: user?.area || '',
  });
  const [matching, setMatching] = useState([]);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchingError, setMatchingError] = useState('');
  const [selectedWorkers, setSelectedWorkers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      addressLine: current.addressLine || user.addressLine || '',
      area: current.area || user.area || '',
      city: current.city || user.city || '',
      pincode: current.pincode || user.pincode || '',
    }));
  }, [user]);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setError('');
  };

  const canPreview = Boolean(form.categoryId && form.city.trim());

  useEffect(() => {
    if (!canPreview) {
      setMatching([]);
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setMatchingLoading(true);
      setMatchingError('');
      try {
        const { data } = await api.get('/requests/matching', {
          params: { categoryId: form.categoryId, city: form.city.trim(), pincode: form.pincode.trim() },
        });
        if (!active) return;
        setMatching(data);
        setSelectedWorkers((current) => current.filter((id) => data.some((worker) => worker.workerProfileId === id)));
      } catch (err) {
        if (active) setMatchingError(apiMessage(err, 'Could not check matching workers.'));
      } finally {
        if (active) setMatchingLoading(false);
      }
    }, 550);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.categoryId, form.city, form.pincode]);

  const selectedCategory = useMemo(
    () => (categories.data || []).find((category) => String(category.id) === String(form.categoryId)),
    [categories.data, form.categoryId],
  );

  const toggleWorker = (workerId) => {
    setSelectedWorkers((current) => {
      if (current.includes(workerId)) return current.filter((id) => id !== workerId);
      if (current.length >= 5) {
        toast.info('You can select at most five workers.');
        return current;
      }
      return [...current, workerId];
    });
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    try {
      // Request reference images are private: the backend stores them outside
      // the public upload folder and serves them only to authorised users.
      const { data } = await api.post('/files/upload?purpose=request', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      update('imageUrl', data.url);
      toast.success('Reference image uploaded.');
    } catch (err) {
      toast.error(apiMessage(err, 'Image upload failed.'));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const validate = () => {
    const next = {};
    if (!form.categoryId) next.categoryId = 'Choose a service category.';
    if (!form.title.trim()) next.title = 'Add a short title.';
    if (form.description.trim().length < 10) next.description = 'Describe the work in at least 10 characters.';
    if (!form.addressLine.trim()) next.addressLine = 'Add the service address.';
    if (!form.city.trim()) next.city = 'City is required for worker matching.';
    if (form.pincode && !/^[0-9]{6}$/.test(form.pincode.trim())) next.pincode = 'PIN code must be 6 digits.';
    if (!form.preferredDate) next.preferredDate = 'Choose a preferred date.';
    if (!form.preferredTime) next.preferredTime = 'Choose a preferred time.';
    if (!form.durationHours || Number(form.durationHours) < 1) next.durationHours = 'Duration must be at least 1 hour.';
    if (form.budget !== '' && Number(form.budget) < 0) next.budget = 'Budget cannot be negative.';
    if (form.distributionMode === 'SELECTED' && selectedWorkers.length === 0) {
      next.selectedWorkerIds = 'Select at least one matching worker, or send to all matching workers.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/requests', {
        ...form,
        categoryId: Number(form.categoryId),
        durationHours: Number(form.durationHours),
        budget: form.budget === '' ? null : Number(form.budget),
        pincode: form.pincode.trim(),
        imageUrl: form.imageUrl || null,
        selectedWorkerIds: form.distributionMode === 'SELECTED' ? selectedWorkers : [],
      });
      toast.success('Request created and distributed to matching workers.');
      navigate(`/customer/requests/${data.id}`);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(apiMessage(err, 'Could not create the request.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">New service request</h1>
          <p className="page-sub">Matching workers send quotations. You stay in control of who you pick.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <form onSubmit={submit} className="grid grid-sidebar" noValidate>
        <div className="stack">
          <div className="card">
            <div className="card-head"><h2>What needs doing?</h2></div>
            <div className="card-body">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="r-category">Service category</label>
                  <select id="r-category" value={form.categoryId} onChange={(e) => update('categoryId', e.target.value)}>
                    <option value="">Select a category</option>
                    {(categories.data || []).map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                  {errors.categoryId ? <span className="field-error">{errors.categoryId}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-title">Request title</label>
                  <input id="r-title" value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="e.g. Deep cleaning of a 2BHK" maxLength={150} />
                  {errors.title ? <span className="field-error">{errors.title}</span> : null}
                </div>
                <div className="field span-2">
                  <label htmlFor="r-description">Problem description</label>
                  <textarea id="r-description" value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="What exactly needs to be done? Mention rooms, fittings, access notes or anything a worker should know." />
                  {errors.description ? <span className="field-error">{errors.description}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-date">Preferred date</label>
                  <input id="r-date" type="date" min={todayISO()} value={form.preferredDate} onChange={(e) => update('preferredDate', e.target.value)} />
                  {errors.preferredDate ? <span className="field-error">{errors.preferredDate}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-time">Preferred time</label>
                  <input id="r-time" type="time" value={form.preferredTime} onChange={(e) => update('preferredTime', e.target.value)} />
                  {errors.preferredTime ? <span className="field-error">{errors.preferredTime}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-duration">Estimated duration (hours)</label>
                  <input id="r-duration" type="number" min="1" max="24" value={form.durationHours} onChange={(e) => update('durationHours', e.target.value)} />
                  {errors.durationHours ? <span className="field-error">{errors.durationHours}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-budget">Budget (₹, optional)</label>
                  <input id="r-budget" type="number" min="0" step="1" value={form.budget} onChange={(e) => update('budget', e.target.value)} placeholder="Leave blank to let workers quote" />
                  {errors.budget ? <span className="field-error">{errors.budget}</span> : null}
                </div>
                <div className="field">
                  <label>Urgency</label>
                  <select value={form.urgency} onChange={(e) => update('urgency', e.target.value)}>
                    <option value="NORMAL">Normal</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div className="field">
                  <label>Reference image (optional)</label>
                  <label className="upload-box">
                    <i className="bi bi-image" /> {uploading ? 'Uploading…' : form.imageUrl ? 'Replace image' : 'Upload a photo of the problem'}
                    <input type="file" accept="image/*" onChange={uploadImage} disabled={uploading} />
                  </label>
                  {form.imageUrl ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => update('imageUrl', '')}>
                      Remove image
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Where is the work?</h2>
              <span className="muted small">Prefilled from your profile — edit if the job is elsewhere.</span>
            </div>
            <div className="card-body">
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="r-address">Address</label>
                  <input id="r-address" value={form.addressLine} onChange={(e) => update('addressLine', e.target.value)} placeholder="House / street / landmark" />
                  {errors.addressLine ? <span className="field-error">{errors.addressLine}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-area">Area / locality</label>
                  <input id="r-area" value={form.area} onChange={(e) => update('area', e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="r-city">City / town / village</label>
                  <input id="r-city" value={form.city} onChange={(e) => update('city', e.target.value)} />
                  {errors.city ? <span className="field-error">{errors.city}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="r-pin">PIN code</label>
                  <input id="r-pin" inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => update('pincode', e.target.value)} />
                  {errors.pincode ? <span className="field-error">{errors.pincode}</span> : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Matching workers</h2>
              {matchingLoading ? <span className="spinner" /> : null}
            </div>
            <div className="card-body">
              {!canPreview ? (
                <p className="muted small mb-0">Choose a service category — workers near your saved location will appear automatically.</p>
              ) : matchingError ? (
                <div className="alert alert-error mb-0">{matchingError}</div>
              ) : matchingLoading ? (
                <Loader label="Checking category and location…" />
              ) : (
                <>
                  <div className={`alert ${matching.length ? 'alert-success' : 'alert-warn'} mb-0`}>
                    {matching.length
                      ? `${matching.length} worker${matching.length === 1 ? '' : 's'} match this category in ${form.city}.`
                      : `No workers currently match ${selectedCategory?.name || 'this category'} in ${form.city}. You can still post the request, but it will have no recipients until matching workers are available.`}
                  </div>

                  {matching.length ? (
                    <div className="stack mt-2">
                      {matching.map((worker) => (
                        <label key={worker.workerProfileId} className="checkbox-row" style={{ alignItems: 'center', gap: 10 }}>
                          <input
                            type="checkbox"
                            checked={selectedWorkers.includes(worker.workerProfileId)}
                            onChange={() => toggleWorker(worker.workerProfileId)}
                            disabled={form.distributionMode !== 'SELECTED'}
                          />
                          <span className="avatar avatar-sm">{worker.fullName?.[0] || 'W'}</span>
                          <span style={{ flex: 1 }}>
                            <span className="strong small" style={{ display: 'block' }}>{worker.fullName}</span>
                            <span className="small">{worker.occupation} · {worker.experienceYears} yrs · {worker.averageRating?.toFixed(1) || '0.0'}★</span>
                          </span>
                          <span className="small strong">{formatCurrency(worker.hourlyRate)}/hr</span>
                        </label>
                      ))}
                    </div>
                  ) : null}
                </>
              )}

              <hr className="divider" />

              <div className="form-section-title" style={{ marginTop: 0 }}>Distribution</div>
              <div className="stack">
                <label className="checkbox-row">
                  <input
                    type="radio"
                    name="distribution"
                    checked={form.distributionMode === 'ALL_MATCHING'}
                    onChange={() => update('distributionMode', 'ALL_MATCHING')}
                  />
                  Send to all matching workers
                </label>
                <label className="checkbox-row">
                  <input
                    type="radio"
                    name="distribution"
                    checked={form.distributionMode === 'SELECTED'}
                    onChange={() => update('distributionMode', 'SELECTED')}
                  />
                  Let me choose up to five
                </label>
              </div>
              {errors.selectedWorkerIds ? <div className="field-error mt-1">{errors.selectedWorkerIds}</div> : null}
              {form.distributionMode === 'SELECTED' ? (
                <p className="hint mt-1">{selectedWorkers.length} of 5 selected.</p>
              ) : null}
            </div>
            <div className="card-foot">
              <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
                {saving ? 'Posting request…' : 'Post request'}
              </button>
            </div>
          </div>

          <div className="trust-note">
            <i className="bi bi-info-circle" />
            <span>
              Only workers in this category with a service area in this location can receive the
              request. Quotations are validated again on the server.
            </span>
          </div>
        </div>
      </form>
    </>
  );
}
