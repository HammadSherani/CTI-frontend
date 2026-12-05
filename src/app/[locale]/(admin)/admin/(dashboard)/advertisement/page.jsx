'use client';

// Admin: repairman ad campaigns (pay per click from the repairman wallet). Review waiting ones:
// approve shows them on the website, reject returns the held budget to the repairman.
// Price per click and minimum budgets are the shared ad settings (Ads > Settings).
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { toast } from 'react-toastify';
import { Link } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import { formatCurrency } from '@/helper/currencyFormatter';
import { AD_STATUS } from '@/components/repairman/adStatus';

const TABS = [
  { id: 'pending_approval', label: 'Waiting for review' },
  { id: 'active', label: 'Running' },
  { id: 'paused', label: 'Paused' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'completed', label: 'Ended' },
  { id: '', label: 'All', count: 'all' },
];

export default function AdminRepairmanAdsPage() {
  const { token } = useSelector((s) => s.auth);
  const headers = { Authorization: `Bearer ${token}` };
  const [status, setStatus] = useState('pending_approval');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], counts: {}, pagination: { pages: 1 } });
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 400); return () => clearTimeout(t); }, [q]);
  useEffect(() => { setPage(1); }, [status, term]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/admin/advertisements', {
        params: { page, limit: 15, ...(status ? { status } : {}), ...(term ? { search: term } : {}) },
        headers: { Authorization: `Bearer ${token}` },
      });
      setRes(data);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [token, page, status, term]);

  useEffect(() => { load(); }, [load]);

  const decide = async (ad, decision) => {
    if (decision === 'rejected' && reason.trim().length < 3) { toast.error('Please give a reason'); return; }
    setBusy(ad._id);
    try {
      const { data } = await axiosInstance.post(`/admin/advertisements/${ad._id}/status`,
        decision === 'active' ? { status: 'active' } : { status: 'rejected', reason: reason.trim() }, { headers });
      toast.success(data.message);
      setRejecting(null);
      setReason('');
      load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Repairman Ads</h1>
          <p className="text-sm text-gray-500">Campaigns pay per click from the repairman&apos;s wallet. Approve to show them as &quot;Sponsored&quot; on the repairmen list, service catalog and home page.</p>
        </div>
        <Link href="/admin/ecom/ads/settings" className="text-sm font-semibold text-primary-600 hover:underline whitespace-nowrap">Price per click &amp; minimums</Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id || 'all'} onClick={() => setStatus(t.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border ${status === t.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
            {t.label} <span className="opacity-70">({res.counts?.[t.count || t.id] || 0})</span>
          </button>
        ))}
      </div>

      <div className="relative max-w-md">
        <Icon icon="mdi:magnify" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Campaign, repairman, shop or email…"
          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
      </div>

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-3">Campaign</th>
              <th className="text-left px-4 py-3">Repairman</th>
              <th className="text-left px-4 py-3">Dates</th>
              <th className="text-right px-4 py-3">Budget</th>
              <th className="text-right px-4 py-3">Clicks</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">Loading…</td></tr>}
            {!loading && !res.data?.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">No campaigns here.</td></tr>}
            {!loading && res.data?.map((ad) => {
              const st = AD_STATUS[ad.status] || AD_STATUS.draft;
              return (
                <tr key={ad._id} className="align-top hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/advertisement/${ad._id}`} className="font-semibold text-gray-900 hover:text-primary-600">{ad.name}</Link>
                    <p className="text-xs text-gray-400">{ad.type === 'service' ? `${ad.serviceList?.length || 0} service(s)` : 'Profile'}</p>
                    {ad.tagline && <p className="text-xs text-gray-600 mt-1 max-w-[240px]">“{ad.tagline}”</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p>{ad.user_id?.repairmanProfile?.shopName || ad.user_id?.name || '—'}</p>
                    <p className="text-xs text-gray-400">{ad.user_id?.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">{new Date(ad.startDate).toLocaleDateString('en-GB')} – {new Date(ad.endDate).toLocaleDateString('en-GB')}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {formatCurrency(ad.totalBudget)}
                    <p className="text-xs text-gray-400">{formatCurrency(ad.dailyBudget)} / day · spent {formatCurrency(ad.spentBudget || 0)}</p>
                  </td>
                  <td className="px-4 py-3 text-right">{ad.clicks || 0}<p className="text-xs text-gray-400">{ad.views || 0} shown</p></td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span>
                    {ad.rejectionReason && <p className="text-[11px] text-gray-500 mt-1 max-w-[160px]">{ad.rejectionReason}</p>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {ad.status === 'pending_approval' && (rejecting === ad._id ? (
                      <div className="flex flex-col items-end gap-2">
                        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the repairman" className="border border-gray-200 rounded-lg px-2 py-1 text-xs w-52" />
                        <div className="flex gap-2">
                          <button onClick={() => { setRejecting(null); setReason(''); }} className="text-xs px-2 py-1 border rounded-lg">Back</button>
                          <button disabled={busy === ad._id} onClick={() => decide(ad, 'rejected')} className="text-xs px-2 py-1 rounded-lg bg-red-600 text-white disabled:opacity-50">Reject</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2 justify-end">
                        <button disabled={busy === ad._id} onClick={() => decide(ad, 'active')} className="text-xs px-3 py-1.5 rounded-lg bg-green-600 text-white disabled:opacity-50">Approve</button>
                        <button onClick={() => setRejecting(ad._id)} className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-600">Reject</button>
                      </div>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {res.pagination?.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Previous</button>
          <span>Page {page} of {res.pagination.pages}</span>
          <button disabled={page >= res.pagination.pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
