'use client';

// Admin: one repairman ad campaign, with approve / reject while it waits for review.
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

const fmt = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export default function AdminRepairmanAdDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useSelector((s) => s.auth);
  const [ad, setAd] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await axiosInstance.get(`/admin/advertisements/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      setAd(data.data);
    } catch (err) {
      handleError(err);
      router.push('/admin/advertisement');
    }
  }, [id, token, router]);

  useEffect(() => { load(); }, [load]);

  const decide = async (status) => {
    if (status === 'rejected' && reason.trim().length < 3) { toast.error('Please give a reason'); return; }
    setBusy(true);
    try {
      const { data } = await axiosInstance.post(`/admin/advertisements/${id}/status`,
        status === 'active' ? { status } : { status, reason: reason.trim() },
        { headers: { Authorization: `Bearer ${token}` } });
      toast.success(data.message);
      load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!ad) return <div className="p-10 text-center text-gray-500">Loading…</div>;
  const st = AD_STATUS[ad.status] || AD_STATUS.draft;
  const r = ad.user_id || {};

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      <Link href="/admin/advertisement" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"><Icon icon="mdi:arrow-left" /> Repairman Ads</Link>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{ad.name}</h1>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
      </div>

      {ad.status === 'pending_approval' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
          <p className="text-sm text-amber-800">The budget ({formatCurrency(ad.reservedAmount || ad.totalBudget)}) is held from the repairman&apos;s wallet. Approve to show it from {new Date(ad.startDate).toLocaleDateString('en-GB')}; reject returns the budget.</p>
          <div className="flex flex-wrap gap-2 items-center">
            <button disabled={busy} onClick={() => decide('active')} className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold disabled:opacity-50">Approve</button>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (needed to reject)" className="flex-1 min-w-[200px] border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white" />
            <button disabled={busy} onClick={() => decide('rejected')} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-50">Reject</button>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4 text-sm">
        <section className="bg-white rounded-xl border border-gray-100 p-5 space-y-1.5">
          <h2 className="font-semibold text-gray-900 mb-1">Repairman</h2>
          <p>{r.repairmanProfile?.shopName || r.name}</p>
          <p className="text-gray-500">{r.email} · {r.phone}</p>
        </section>
        <section className="bg-white rounded-xl border border-gray-100 p-5 space-y-1.5">
          <h2 className="font-semibold text-gray-900 mb-1">Campaign</h2>
          <p className="flex justify-between"><span className="text-gray-500">Promotes</span><span>{ad.type === 'service' ? 'Services' : 'Profile'}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Dates</span><span>{new Date(ad.startDate).toLocaleDateString('en-GB')} – {new Date(ad.endDate).toLocaleDateString('en-GB')}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Daily / total budget</span><span>{formatCurrency(ad.dailyBudget)} / {formatCurrency(ad.totalBudget)}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Spent</span><span>{formatCurrency(ad.spentBudget || 0)}</span></p>
          <p className="flex justify-between"><span className="text-gray-500">Shown / clicks</span><span>{ad.views || 0} / {ad.clicks || 0}</span></p>
          {ad.tagline && <p className="pt-1 text-gray-700">“{ad.tagline}”</p>}
        </section>
      </div>

      {ad.type === 'service' && (
        <section className="bg-white rounded-xl border border-gray-100 p-5 text-sm">
          <h2 className="font-semibold text-gray-900 mb-2">Services</h2>
          {(ad.serviceList || []).map((s) => (
            <p key={s._id} className="flex justify-between py-1"><span>{s.title}{s.status !== 'approved' || s.isActive === false ? ' (not live)' : ''}</span><span className="text-gray-500">{formatCurrency(s.pricing?.total || 0)}</span></p>
          ))}
        </section>
      )}

      <section className="bg-white rounded-xl border border-gray-100 p-5 text-sm">
        <h2 className="font-semibold text-gray-900 mb-2">History</h2>
        {(ad.statusHistory || []).slice().reverse().map((h, i) => (
          <p key={i} className="py-1 flex justify-between gap-4"><span>{(AD_STATUS[h.status]?.label || h.status)}{h.note ? ` — ${h.note}` : ''}</span><span className="text-gray-400 whitespace-nowrap">{fmt(h.createdAt)}</span></p>
        ))}
      </section>
    </div>
  );
}
