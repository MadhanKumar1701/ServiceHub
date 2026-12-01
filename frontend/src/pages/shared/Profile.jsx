import { useEffect, useState } from 'react';
import api, { apiMessage, assetUrl, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import { initials } from '../../utils/format.js';

const EMPTY_ACCOUNT = {
  firstName: '',
  lastName: '',
  phone: '',
  addressLine: '',
  area: '',
  town: '',
  city: '',
  state: '',
  pincode: '',
};

const EMPTY_PROFESSIONAL = {
  categoryId: '',
  occupation: '',
  skills: '',
  experienceYears: '',
  description: '',
  hourlyRate: '',
  dailyRate: '',
  workingDays: '',
  languages: '',
  availableFrom: '',
  availableTo: '',
  profilePhotoUrl: '',
};

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const isWorker = user?.role === 'WORKER';

  const [account, setAccount] = useState(EMPTY_ACCOUNT);
  const [accountErrors, setAccountErrors] = useState({});
  const [accountError, setAccountError] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const professional = useApi(
    () => (isWorker ? api.get('/workers/profile').then((r) => r.data) : Promise.resolve(null)),
    [isWorker],
  );
  const categories = useApi(() => api.get('/categories').then((r) => r.data), []);
  const [work, setWork] = useState(EMPTY_PROFESSIONAL);
  const [workErrors, setWorkErrors] = useState({});
  const [workError, setWorkError] = useState('');
  const [savingWork, setSavingWork] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (user) {
      setAccount({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        addressLine: user.addressLine || '',
        area: user.area || '',
        town: user.town || '',
        city: user.city || '',
        state: user.state || '',
        pincode: user.pincode || '',
      });
    }
  }, [user]);

  useEffect(() => {
    const data = professional.data;
    if (!data) return;
    setWork({
      categoryId: data.categoryId || '',
      occupation: data.occupation || '',
      skills: data.skills || '',
      experienceYears: data.experienceYears ?? '',
      description: data.description || '',
      hourlyRate: data.hourlyRate ?? '',
      dailyRate: data.dailyRate ?? '',
      workingDays: data.workingDays || '',
      languages: data.languages || '',
      availableFrom: data.availableFrom || '',
      availableTo: data.availableTo || '',
      profilePhotoUrl: data.profilePhotoUrl || '',
    });
  }, [professional.data]);

  const saveAccount = async (event) => {
    event.preventDefault();
    setSavingAccount(true);
    setAccountError('');
    setAccountErrors({});
    try {
      await api.put('/auth/me', account);
      await refreshUser();
      toast.success('Profile details updated.');
    } catch (err) {
      setAccountErrors(fieldErrors(err));
      setAccountError(apiMessage(err, 'Could not update your profile.'));
    } finally {
      setSavingAccount(false);
    }
  };

  const saveWork = async (event) => {
    event.preventDefault();
    setSavingWork(true);
    setWorkError('');
    setWorkErrors({});
    try {
      await api.put('/workers/profile', {
        ...work,
        categoryId: work.categoryId ? Number(work.categoryId) : null,
        experienceYears: Number(work.experienceYears || 0),
        hourlyRate: work.hourlyRate === '' ? null : Number(work.hourlyRate),
        dailyRate: work.dailyRate === '' ? null : Number(work.dailyRate),
        profilePhotoUrl: work.profilePhotoUrl || null,
      });
      await professional.reload();
      toast.success('Professional profile updated.');
    } catch (err) {
      setWorkErrors(fieldErrors(err));
      setWorkError(apiMessage(err, 'Could not update the professional profile.'));
    } finally {
      setSavingWork(false);
    }
  };

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    try {
      const { data } = await api.post('/files/upload', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setWork((current) => ({ ...current, profilePhotoUrl: data.url }));
      toast.success('Photo uploaded. Save the professional profile to apply it.');
    } catch (err) {
      toast.error(apiMessage(err, 'Photo upload failed.'));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Profile</h1>
          <p className="page-sub">Keep your contact details and public profile accurate.</p>
        </div>
      </div>

      <div className="card card-pad mb-3">
        <div className="profile-banner">
          <span className="avatar avatar-lg">
            {work.profilePhotoUrl ? <img src={assetUrl(work.profilePhotoUrl)} alt="" /> : initials(user?.fullName)}
          </span>
          <div style={{ flex: 1 }}>
            <h2>{user?.fullName}</h2>
            <p className="muted" style={{ margin: 0 }}>
              {user?.email} · {user?.role}
            </p>
          </div>
          {isWorker ? (
            <label className="btn btn-outline btn-sm" style={{ margin: 0 }}>
              {uploading ? 'Uploading…' : 'Upload photo'}
              <input type="file" accept="image/*" onChange={uploadPhoto} style={{ display: 'none' }} disabled={uploading} />
            </label>
          ) : null}
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head"><h2>Contact and address</h2></div>
          <div className="card-body">
            {accountError ? <div className="alert alert-error">{accountError}</div> : null}
            <form onSubmit={saveAccount}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="p-first">First name</label>
                  <input id="p-first" value={account.firstName} onChange={(e) => setAccount({ ...account, firstName: e.target.value })} />
                  {accountErrors.firstName ? <span className="field-error">{accountErrors.firstName}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="p-last">Last name</label>
                  <input id="p-last" value={account.lastName} onChange={(e) => setAccount({ ...account, lastName: e.target.value })} />
                  {accountErrors.lastName ? <span className="field-error">{accountErrors.lastName}</span> : null}
                </div>
                <div className="field span-2">
                  <label htmlFor="p-phone">Phone</label>
                  <input id="p-phone" inputMode="numeric" maxLength={10} value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} />
                  {accountErrors.phone ? <span className="field-error">{accountErrors.phone}</span> : null}
                </div>
                <div className="field span-2">
                  <label htmlFor="p-address">Address</label>
                  <input id="p-address" value={account.addressLine} onChange={(e) => setAccount({ ...account, addressLine: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="p-area">Area</label>
                  <input id="p-area" value={account.area} onChange={(e) => setAccount({ ...account, area: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="p-town">Village / town</label>
                  <input id="p-town" value={account.town} onChange={(e) => setAccount({ ...account, town: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="p-city">City</label>
                  <input id="p-city" value={account.city} onChange={(e) => setAccount({ ...account, city: e.target.value })} />
                  {accountErrors.city ? <span className="field-error">{accountErrors.city}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="p-state">State</label>
                  <input id="p-state" value={account.state} onChange={(e) => setAccount({ ...account, state: e.target.value })} />
                  {accountErrors.state ? <span className="field-error">{accountErrors.state}</span> : null}
                </div>
                <div className="field">
                  <label htmlFor="p-pin">PIN code</label>
                  <input id="p-pin" inputMode="numeric" maxLength={6} value={account.pincode} onChange={(e) => setAccount({ ...account, pincode: e.target.value })} />
                  {accountErrors.pincode ? <span className="field-error">{accountErrors.pincode}</span> : null}
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={savingAccount}>
                  {savingAccount ? 'Saving…' : 'Save account details'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {isWorker ? (
          <div className="card">
            <div className="card-head"><h2>Professional profile</h2></div>
            <div className="card-body">
              {professional.loading ? <Loader label="Loading professional profile…" /> : (
                <>
                  {workError ? <div className="alert alert-error">{workError}</div> : null}
                  <form onSubmit={saveWork}>
                    <div className="form-grid">
                      <div className="field span-2">
                        <label htmlFor="w-category">Primary category</label>
                        <select id="w-category" value={work.categoryId} onChange={(e) => setWork({ ...work, categoryId: e.target.value })}>
                          <option value="">Select category</option>
                          {(categories.data || []).map((category) => (
                            <option key={category.id} value={category.id}>{category.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="w-occupation">Occupation</label>
                        <input id="w-occupation" value={work.occupation} onChange={(e) => setWork({ ...work, occupation: e.target.value })} />
                        {workErrors.occupation ? <span className="field-error">{workErrors.occupation}</span> : null}
                      </div>
                      <div className="field">
                        <label htmlFor="w-exp">Experience (years)</label>
                        <input id="w-exp" type="number" min="0" value={work.experienceYears} onChange={(e) => setWork({ ...work, experienceYears: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-hourly">Hourly rate (₹)</label>
                        <input id="w-hourly" type="number" min="0" value={work.hourlyRate} onChange={(e) => setWork({ ...work, hourlyRate: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-daily">Daily rate (₹)</label>
                        <input id="w-daily" type="number" min="0" value={work.dailyRate} onChange={(e) => setWork({ ...work, dailyRate: e.target.value })} />
                      </div>
                      <div className="field span-2">
                        <label htmlFor="w-skills">Skills</label>
                        <input id="w-skills" value={work.skills} onChange={(e) => setWork({ ...work, skills: e.target.value })} />
                      </div>
                      <div className="field span-2">
                        <label htmlFor="w-desc">Description</label>
                        <textarea id="w-desc" value={work.description} onChange={(e) => setWork({ ...work, description: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-days">Working days</label>
                        <input id="w-days" value={work.workingDays} onChange={(e) => setWork({ ...work, workingDays: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-lang">Languages</label>
                        <input id="w-lang" value={work.languages} onChange={(e) => setWork({ ...work, languages: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-from">Available from</label>
                        <input id="w-from" type="time" value={work.availableFrom} onChange={(e) => setWork({ ...work, availableFrom: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor="w-to">Available to</label>
                        <input id="w-to" type="time" value={work.availableTo} onChange={(e) => setWork({ ...work, availableTo: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-actions">
                      <button type="submit" className="btn btn-primary" disabled={savingWork}>
                        {savingWork ? 'Saving…' : 'Save professional profile'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-head"><h2>How your details are used</h2></div>
            <div className="card-body">
              <p className="muted small">
                Your name, phone and address are shared only with workers who receive one of your
                requests. Workers never see your password or email unless you contact them directly.
              </p>
              <div className="role-note">
                Need to work on the platform too? Use a separate email address to create a worker account.
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
