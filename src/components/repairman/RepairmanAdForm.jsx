'use client';

// Create / edit a repairman ad campaign (pay per click from the wallet).
// On "Submit for review" the total budget is held from the wallet; when the wallet is short the
// campaign stays a draft and the repairman is sent to top up.
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { toast } from 'react-toastify';
import { useRouter, Link } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import { formatCurrency } from '@/helper/currencyFormatter';

// local date (toISOString would give yesterday early in the morning here)
const todayIso = () => new Date().toLocaleDateString('en-CA');

export default function RepairmanAdForm({ campaign = null }) {
  const router = useRouter();
  const { token } = useSelector((s) => s.auth);
  const headers = { Authorization: `Bearer ${token}` };
  const editing = Boolean(campaign);

  const [settings, setSettings] = useState(null);
  const [services, setServices] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => ({
    name: campaign?.name || '',
    type: campaign?.type || 'profile',
    tagline: campaign?.tagline || '',
    serviceList: (campaign?.serviceList || []).map((s) => String(s._id || s)),
    startDate: campaign?.startDate ? new Date(campaign.startDate).toISOString().slice(0, 10) : todayIso(),
    dailyBudget: campaign?.dailyBudget ?? '',
    totalBudget: campaign?.totalBudget ?? '',
  }));

  useEffect(() => {
    if (!token) return;
    Promise.all([
      axiosInstance.get('/repairman/advertisements/settings', { headers }),
      axiosInstance.get('/repairman/services', { headers, params: { limit: 100 } }),
    ]).then(([s, sv]) => {
      setSettings(s.data.data);
      const list = sv.data?.data?.services || sv.data?.data || [];
      setServices((Array.isArray(list) ? list : []).filter((x) => x.status === 'approved' && x.isActive !== false));
    }).catch(handleError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleService = (id) => set('serviceList', form.serviceList.includes(id) ? form.serviceList.filter((x) => x !== id) : [...form.serviceList, id]);

  const daily = Number(form.dailyBudget) || 0;
  const total = Number(form.totalBudget) || 0;
  const cpc = settings?.costPerClick || 0;
  const days = daily > 0 && total > 0 ? Math.ceil(total / daily) : 0;
  const clicks = cpc > 0 ? Math.floor(total / cpc) : 0;
  const available = settings?.wallet?.available ?? 0;
  const short = total > available ? Math.ceil((total - available) * 100) / 100 : 0;

  const problems = useMemo(() => {
    const p = [];
    if (form.name.trim().length < 3) p.push('Give the campaign a name (3+ characters)');
    if (form.type === 'service' && !form.serviceList.length) p.push('Choose at least one service');
    if (settings && daily < settings.minDailyBudget) p.push(`Daily budget must be at least ${formatCurrency(settings.minDailyBudget)}`);
    if (settings && total < settings.minTotalBudget) p.push(`Total budget must be at least ${formatCurrency(settings.minTotalBudget)}`);
    if (daily > total && total > 0) p.push('Daily budget cannot be more than the total budget');
    return p;
  }, [form, settings, daily, total]);

  const save = async (submit) => {
    if (problems.length) { toast.error(problems[0]); return; }
    setSaving(true);
    try {
      const body = { ...form, dailyBudget: daily, totalBudget: total };
      const { data } = editing
        ? await axiosInstance.put(`/repairman/advertisements/${campaign._id}`, body, { headers })
        : await axiosInstance.post('/repairman/advertisements', body, { headers });
      const id = data.data._id;
      if (!submit) {
        toast.success('Saved as a draft');
        router.push(`/repair-man/ads/${id}`);
        return;
      }
      try {
        await axiosInstance.post(`/repairman/advertisements/${id}/submit`, {}, { headers });
        toast.success('Submitted for review. The budget is held from your wallet.');
        router.push(`/repair-man/ads/${id}`);
      } catch (err) {
        if (err?.response?.status === 402) {
          const needed = err.response.data?.data?.needed;
          toast.info('Saved as a draft. Top up your wallet, then submit the campaign.', { autoClose: 8000 });
          router.push(needed ? `/repair-man/earning?topup=${Math.ceil(needed)}` : '/repair-man/earning');
          return;
        }
        throw err;
      }
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full px-4 py-2.5 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Campaign</h2>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Name (only you and the admin see it)</label>
          <input className={input} value={form.name} maxLength={100} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Summer screen repairs" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">What to promote</label>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { v: 'profile', t: 'My profile', d: 'Your shop on the repairmen list, the service catalog and the home page' },
              { v: 'service', t: 'Some of my services', d: 'Chosen catalog services, also shown in the service catalog' },
            ].map((o) => (
              <button key={o.v} type="button" onClick={() => set('type', o.v)}
                className={`text-left rounded-lg border-2 p-3 ${form.type === o.v ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <p className="font-semibold text-sm text-gray-900">{o.t}</p>
                <p className="text-xs text-gray-500 mt-0.5">{o.d}</p>
              </button>
            ))}
          </div>
        </div>
        {form.type === 'service' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Services ({form.serviceList.length} chosen)</label>
            {services.length ? (
              <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                {services.map((s) => (
                  <label key={s._id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={form.serviceList.includes(String(s._id))} onChange={() => toggleService(String(s._id))} />
                      {s.title}
                    </span>
                    <span className="text-gray-500">{formatCurrency(s.pricing?.total || 0)}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">You have no approved, active services. <Link href="/repair-man/service-catalog" className="text-primary-600 underline">Add one</Link>.</p>
            )}
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Short line shown on the ad (optional)</label>
          <input className={input} value={form.tagline} maxLength={140} onChange={(e) => set('tagline', e.target.value)} placeholder="e.g. Same-day screen repair, 6 months warranty" />
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Budget and dates</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start date</label>
            <input type="date" className={input} min={editing ? undefined : todayIso()} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Daily budget (TRY)</label>
            <input type="number" min={settings?.minDailyBudget || 1} step="1" className={input} value={form.dailyBudget} onChange={(e) => set('dailyBudget', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total budget (TRY)</label>
            <input type="number" min={settings?.minTotalBudget || 5} step="1" className={input} value={form.totalBudget} onChange={(e) => set('totalBudget', e.target.value)} />
          </div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-center text-sm">
          <div className="bg-gray-50 rounded-lg p-3"><p className="text-xs text-gray-500">Price per click</p><p className="font-bold">{formatCurrency(cpc)}</p></div>
          <div className="bg-gray-50 rounded-lg p-3"><p className="text-xs text-gray-500">About</p><p className="font-bold">{clicks.toLocaleString()} clicks</p></div>
          <div className="bg-gray-50 rounded-lg p-3"><p className="text-xs text-gray-500">Runs for up to</p><p className="font-bold">{days} day{days === 1 ? '' : 's'}</p></div>
        </div>
        <p className="text-xs text-gray-500">Only clicks cost money; being shown is free. When the campaign ends, whatever it did not spend goes back to your wallet.</p>
      </section>

      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Paid from your wallet</h2>
          <Link href="/repair-man/earning?topup=1" className="text-sm font-semibold text-primary-600 hover:underline">Top up</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-gray-50 rounded-lg p-3"><p className="text-xs text-gray-500">Available</p><p className="text-lg font-bold">{formatCurrency(available)}</p></div>
          <div className="bg-gray-50 rounded-lg p-3"><p className="text-xs text-gray-500">This campaign holds</p><p className="text-lg font-bold">{formatCurrency(total)}</p></div>
        </div>
        {short > 0 ? (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            Your wallet is {formatCurrency(short)} short. Submitting saves the campaign as a draft and takes you to top up.
          </p>
        ) : (
          <p className="text-xs text-green-700 bg-green-50 border border-green-100 rounded-lg px-3 py-2">The total budget is held from your wallet when you submit. No card needed.</p>
        )}
      </section>

      <div className="flex flex-wrap gap-3 justify-end">
        <button type="button" onClick={() => router.back()} className="px-5 py-2.5 rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50">Cancel</button>
        <button type="button" disabled={saving} onClick={() => save(false)} className="px-5 py-2.5 rounded-lg border border-primary-600 text-primary-700 text-sm font-semibold hover:bg-primary-50 disabled:opacity-50">Save draft</button>
        <button type="button" disabled={saving} onClick={() => save(true)} className="px-5 py-2.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-50 inline-flex items-center gap-2">
          {saving && <Icon icon="mdi:loading" className="animate-spin" />} Submit for review
        </button>
      </div>
    </div>
  );
}
