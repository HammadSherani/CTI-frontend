'use client';

// One repairman ad campaign: numbers, daily results, and its actions.
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { toast } from 'react-toastify';
import { Link, useRouter } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import { formatCurrency } from '@/helper/currencyFormatter';
import { AD_STATUS } from '@/components/repairman/adStatus';

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export default function RepairmanAdDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useSelector((s) => s.auth);
  const headers = { Authorization: `Bearer ${token}` };
  const [ad, setAd] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await axiosInstance.get(`/repairman/advertisements/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setAd(data.data);
    } catch (err) {
      handleError(err);
      router.push('/repair-man/ads');
    }
  }, [id, token, router]);

  useEffect(() => { load(); }, [load]);

  const act = async (action) => {
    setBusy(action);
    try {
      if (action === 'delete') {
        if (!window.confirm('Delete this campaign? A running campaign stops and its unspent budget goes back to your wallet.')) return;
        await axiosInstance.delete(`/repairman/advertisements/${id}`, { headers });
        toast.success('Campaign deleted');
        router.push('/repair-man/ads');
        return;
      }
      const { data } = await axiosInstance.post(`/repairman/advertisements/${id}/${action}`, {}, { headers });
      toast.success(data.message);
      setAd((a) => ({ ...a, ...data.data }));
    } catch (err) {
      if (err?.response?.status === 402) {
        const needed = err.response.data?.data?.needed;
        toast.info(err.response.data?.message || 'Top up your wallet first.', { autoClose: 8000 });
        router.push(needed ? `/repair-man/earning?topup=${Math.ceil(needed)}` : '/repair-man/earning');
        return;
      }
      handleError(err);
    } finally {
      setBusy('');
    }
  };

  if (!ad) {
    return <div className="p-10 text-center text-gray-500">Loading…</div>;
  }

  const st = AD_STATUS[ad.status] || AD_STATUS.draft;
  const ctr = ad.views ? ((ad.clicks / ad.views) * 100).toFixed(1) : '0.0';
  const btn = 'px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 inline-flex items-center gap-2';

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-5xl mx-auto">
      <Link href="/repair-man/ads" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"><Icon icon="mdi:arrow-left" /> Ads</Link>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{ad.name}</h1>
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            {ad.type === 'service' ? 'Promotes your services' : 'Promotes your profile'} · {fmt(ad.startDate)} – {fmt(ad.endDate)}
          </p>
          {ad.tagline && <p className="text-sm text-gray-700 mt-1">“{ad.tagline}”</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {['draft', 'rejected'].includes(ad.status) && (
            <>
              <Link href={`/repair-man/ads/${ad._id}/edit`} className={`${btn} border border-gray-300 text-gray-700 hover:bg-gray-50`}><Icon icon="mdi:pencil" /> Edit</Link>
              <button disabled={!!busy} onClick={() => act('submit')} className={`${btn} bg-primary-600 text-white hover:bg-primary-700`}><Icon icon="mdi:send" /> Submit for review</button>
            </>
          )}
          {ad.status === 'active' && <button disabled={!!busy} onClick={() => act('pause')} className={`${btn} bg-blue-50 text-blue-700 hover:bg-blue-100`}><Icon icon="mdi:pause" /> Pause</button>}
          {ad.status === 'paused' && <button disabled={!!busy} onClick={() => act('resume')} className={`${btn} bg-green-50 text-green-700 hover:bg-green-100`}><Icon icon="mdi:play" /> Resume</button>}
          {ad.status !== 'pending_approval' && <button disabled={!!busy} onClick={() => act('delete')} className={`${btn} text-red-600 hover:bg-red-50`}><Icon icon="mdi:delete-outline" /> Delete</button>}
        </div>
      </div>

      {ad.status === 'rejected' && ad.rejectionReason && (
        <p className="text-sm bg-red-50 border border-red-100 text-red-700 rounded-lg px-4 py-3">Rejected: {ad.rejectionReason}. The budget went back to your wallet. Edit the campaign and submit it again.</p>
      )}
      {ad.status === 'pending_approval' && (
        <p className="text-sm bg-amber-50 border border-amber-100 text-amber-800 rounded-lg px-4 py-3">Waiting for the admin. The budget ({formatCurrency(ad.reservedAmount || ad.totalBudget)}) is held from your wallet; if the campaign is rejected it comes back.</p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Spent', formatCurrency(ad.spentBudget || 0)],
          ['Left', formatCurrency(ad.remainingBudget ?? ad.totalBudget)],
          ['Shown', (ad.views || 0).toLocaleString()],
          ['Clicks', (ad.clicks || 0).toLocaleString()],
          ['Click rate', `${ctr}%`],
        ].map(([l, v]) => (
          <div key={l} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">{l}</p>
            <p className="text-xl font-bold text-gray-900">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="bg-white rounded-xl border border-gray-100 p-5 text-sm space-y-2">
          <h2 className="font-semibold text-gray-900 mb-1">Budget</h2>
          <p className="flex justify-between"><span className="text-gray-500">Daily budget</span><span>{formatCurrency(ad.dailyBudget)}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Total budget</span><span>{formatCurrency(ad.totalBudget)}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Price per click</span><span>{ad.costPerClick ? formatCurrency(ad.costPerClick) : '—'}</span></p>
          {ad.settledAt && <p className="flex justify-between"><span className="text-gray-500">Settled</span><span>{formatCurrency(ad.settledSpent)} spent, rest returned</span></p>}
        </section>
        {ad.type === 'service' && (
          <section className="bg-white rounded-xl border border-gray-100 p-5 text-sm">
            <h2 className="font-semibold text-gray-900 mb-2">Services</h2>
            <ul className="space-y-1">
              {(ad.serviceList || []).map((s) => (
                <li key={s._id} className="flex justify-between"><span>{s.title}</span><span className="text-gray-500">{formatCurrency(s.pricing?.total || 0)}</span></li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {ad.dailyStats?.length > 0 && (
        <section className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
          <h2 className="font-semibold text-gray-900 px-5 pt-5 pb-2">By day</h2>
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase"><tr><th className="text-left px-5 py-2">Day</th><th className="text-right px-5 py-2">Shown</th><th className="text-right px-5 py-2">Clicks</th><th className="text-right px-5 py-2">Spent</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {[...ad.dailyStats].reverse().map((d) => (
                <tr key={d.date}><td className="px-5 py-2">{fmt(d.date)}</td><td className="px-5 py-2 text-right">{d.views}</td><td className="px-5 py-2 text-right">{d.clicks}</td><td className="px-5 py-2 text-right">{formatCurrency(d.spent || 0)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
