'use client';

// Repairman ad campaigns: pay per click from the wallet, shown as "Sponsored" on the website.
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { Link } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import { formatCurrency } from '@/helper/currencyFormatter';
import { AD_STATUS } from '@/components/repairman/adStatus';

const TABS = [
  { id: '', label: 'All', count: 'all' },
  { id: 'active', label: 'Running' },
  { id: 'pending_approval', label: 'Waiting for review' },
  { id: 'paused', label: 'Paused' },
  { id: 'draft', label: 'Drafts' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'completed', label: 'Ended' },
];

export default function RepairmanAdsPage() {
  const { token } = useSelector((s) => s.auth);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], counts: {}, wallet: null, pagination: { pages: 1 } });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/repairman/advertisements', {
        params: { page, limit: 10, ...(status ? { status } : {}) },
        headers: { Authorization: `Bearer ${token}` },
      });
      setRes(data);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }, [token, page, status]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [status]);

  const w = res.wallet;
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ads</h1>
          <p className="text-sm text-gray-500">Get more customers: your shop or services shown as &quot;Sponsored&quot; on the website. You pay only for clicks.</p>
        </div>
        <Link href="/repair-man/ads/create" className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold px-4 py-2.5 rounded-lg text-sm">
          <Icon icon="mdi:plus" className="w-5 h-5" /> New campaign
        </Link>
      </div>

      {w && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Wallet available</p>
            <p className="text-xl font-bold text-gray-900">{formatCurrency(w.available)}</p>
            <Link href="/repair-man/earning?topup=1" className="text-xs text-primary-600 font-semibold hover:underline">Top up</Link>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Held for campaigns</p>
            <p className="text-xl font-bold text-gray-900">{formatCurrency(w.adReserved)}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">Spent on ads</p>
            <p className="text-xl font-bold text-gray-900">{formatCurrency(w.adSpent)}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id || 'all'} onClick={() => setStatus(t.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border ${status === t.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
            {t.label} <span className="opacity-70">({res.counts?.[t.count || t.id] || 0})</span>
          </button>
        ))}
      </div>

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-3">Campaign</th>
              <th className="text-left px-4 py-3">Dates</th>
              <th className="text-right px-4 py-3">Spent / budget</th>
              <th className="text-right px-4 py-3">Shown</th>
              <th className="text-right px-4 py-3">Clicks</th>
              <th className="text-left px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">Loading…</td></tr>}
            {!loading && !res.data?.length && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No campaigns yet. <Link href="/repair-man/ads/create" className="text-primary-600 underline">Create your first one</Link>.</td></tr>
            )}
            {!loading && res.data?.map((ad) => {
              const st = AD_STATUS[ad.status] || AD_STATUS.draft;
              return (
                <tr key={ad._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/repair-man/ads/${ad._id}`} className="font-semibold text-gray-900 hover:text-primary-600">{ad.name}</Link>
                    <p className="text-xs text-gray-400">{ad.type === 'service' ? `${ad.serviceList?.length || 0} service(s)` : 'Profile'}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-gray-600 text-xs">
                    {new Date(ad.startDate).toLocaleDateString('en-GB')} – {new Date(ad.endDate).toLocaleDateString('en-GB')}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{formatCurrency(ad.spentBudget || 0)} / {formatCurrency(ad.totalBudget)}</td>
                  <td className="px-4 py-3 text-right">{(ad.views || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">{(ad.clicks || 0).toLocaleString()}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span></td>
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
