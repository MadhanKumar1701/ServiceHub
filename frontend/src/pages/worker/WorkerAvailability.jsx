import { useEffect, useState } from 'react';
import api, { apiMessage } from '../../services/api.js';
import useApi from '../../hooks/useApi.js';
import Loader from '../../components/Loader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useWorkerLanguage } from '../../context/WorkerLanguageContext.jsx';

export default function WorkerAvailability() {
  const { t } = useWorkerLanguage();
  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([api.get('/workers/profile'), api.get('/workers/service-areas')]).then(([profile, areas]) => ({
        profile: profile.data,
        areas: areas.data,
      })),
    [],
  );
  const toast = useToast();
  const [form, setForm] = useState({ available: true, workingDays: '', availableFrom: '', availableTo: '' });
  const [saving, setSaving] = useState(false);
  const [newArea, setNewArea] = useState({ city: '', area: '', pincode: '' });
  const [areaError, setAreaError] = useState('');
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    if (!data?.profile) return;
    setForm({
      available: data.profile.available,
      workingDays: data.profile.workingDays || '',
      availableFrom: data.profile.availableFrom || '',
      availableTo: data.profile.availableTo || '',
    });
  }, [data?.profile]);

  if (loading) return <Loader label={t('availability.loading')} />;
  if (error) return <div className="alert alert-error">{error}</div>;

  const profile = data.profile;
  const areas = data.areas || [];

  const saveAvailability = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put('/workers/availability', form);
      toast.success(form.available ? t('availability.availableToast') : t('availability.unavailableToast'));
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, t('availability.saveError')));
    } finally {
      setSaving(false);
    }
  };

  const addArea = async (event) => {
    event.preventDefault();
    if (!newArea.city.trim()) {
      setAreaError(t('availability.cityRequired'));
      return;
    }
    if (newArea.pincode && !/^[0-9]{6}$/.test(newArea.pincode)) {
      setAreaError(t('availability.pinInvalid'));
      return;
    }
    setAdding(true);
    setAreaError('');
    try {
      await api.post('/workers/service-areas', {
        city: newArea.city.trim(),
        area: newArea.area.trim(),
        pincode: newArea.pincode.trim(),
      });
      setNewArea({ city: '', area: '', pincode: '' });
      toast.success(t('availability.areaAdded'));
      await reload();
    } catch (err) {
      setAreaError(apiMessage(err, t('availability.addError')));
    } finally {
      setAdding(false);
    }
  };

  const removeArea = async (area) => {
    setRemovingId(`${area.city}-${area.area}-${area.pincode}`);
    try {
      await api.delete('/workers/service-areas', {
        params: { city: area.city, area: area.area, pincode: area.pincode },
      });
      toast.success(t('availability.areaRemoved'));
      await reload();
    } catch (err) {
      toast.error(apiMessage(err, t('availability.removeError')));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{t('availability.title')}</h1>
          <p className="page-sub">{t('availability.subtitle')}</p>
        </div>
      </div>

      {!profile.approved ? (
        <div className="alert alert-warn">
          {t('availability.suspended')}
        </div>
      ) : null}

      <div className="grid grid-2">
        <div className="card">
          <div className="card-head"><h2>{t('availability.workingAvailability')}</h2></div>
          <div className="card-body">
            <form onSubmit={saveAvailability}>
              <label className="checkbox-row" style={{ marginBottom: 18 }}>
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(event) => setForm({ ...form, available: event.target.checked })}
                />
                {t('availability.availableCheckbox')}
              </label>
              <div className="field">
                <label htmlFor="a-days">{t('availability.workingDays')}</label>
                <input
                  id="a-days"
                  value={form.workingDays}
                  onChange={(event) => setForm({ ...form, workingDays: event.target.value })}
                  placeholder="Mon,Tue,Wed,Thu,Fri,Sat"
                />
                <span className="hint">{t('availability.workingDaysHint')}</span>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="a-from">{t('availability.availableFrom')}</label>
                  <input id="a-from" type="time" value={form.availableFrom} onChange={(event) => setForm({ ...form, availableFrom: event.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="a-to">{t('availability.availableTo')}</label>
                  <input id="a-to" type="time" value={form.availableTo} onChange={(event) => setForm({ ...form, availableTo: event.target.value })} />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? t('common.saving') : t('availability.saveAvailability')}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>{t('availability.serviceAreas')}</h2>
            <span className="muted small">{t('availability.registered', { count: areas.length })}</span>
          </div>
          <div className="card-body">
            {areas.length === 0 ? (
              <EmptyState icon="bi-geo-alt" title={t('availability.noAreas')} message={t('availability.noAreasMessage')} />
            ) : (
              <div className="pill-row mb-3">
                {areas.map((area, index) => {
                  const key = `${area.city}-${area.area}-${area.pincode}-${index}`;
                  const busy = removingId === `${area.city}-${area.area}-${area.pincode}`;
                  return (
                    <span className="pill" key={key}>
                      {[area.area, area.city, area.pincode].filter(Boolean).join(', ')}
                      <button
                        type="button"
                        className="pill-remove"
                        onClick={() => removeArea(area)}
                        disabled={busy || areas.length <= 1}
                        aria-label={t('availability.removeArea', { city: area.city })}
                        title={areas.length <= 1 ? t('availability.keepOne') : t('availability.removeTitle')}
                      >
                        {busy ? '…' : '×'}
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <form onSubmit={addArea} className="mt-3">
              <div className="form-section-title" style={{ marginTop: 0 }}>{t('availability.addAreaTitle')}</div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="area-city">{t('availability.cityLabel')}</label>
                  <input id="area-city" value={newArea.city} onChange={(event) => setNewArea({ ...newArea, city: event.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="area-locality">{t('availability.areaOptional')}</label>
                  <input id="area-locality" value={newArea.area} onChange={(event) => setNewArea({ ...newArea, area: event.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="area-pin">{t('availability.pinOptional')}</label>
                  <input id="area-pin" inputMode="numeric" maxLength={6} value={newArea.pincode} onChange={(event) => setNewArea({ ...newArea, pincode: event.target.value })} />
                </div>
              </div>
              {areaError ? <div className="alert alert-error">{areaError}</div> : null}
              <button type="submit" className="btn btn-outline btn-sm" disabled={adding}>
                {adding ? t('availability.adding') : t('availability.addArea')}
              </button>
            </form>

            <div className="trust-note mt-3">
              <i className="bi bi-info-circle" />
              <span>{t('availability.trust')}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
