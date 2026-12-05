'use client';

// Repairman: every quotation sent (chat quotes and accepted catalog requests), with status tabs,
// a customer search, and shortcuts to the quotation and the chat.
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import { useChat } from '@/hooks/useChat';
import { STATUS_META } from '@/components/chat/quotationView';
import { formatCurrency } from '@/helper/currencyFormatter';

const TABS = [
  { id: '', label: 'All', count: 'all' },
  { id: 'open', label: 'Waiting for customer' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'expired', label: 'Expired' },
  { id: 'replaced', label: 'Replaced' },
];
const fmt = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const nameOf = (v) => (v && typeof v === 'object' ? v.name : '') || '';

function timeLeft(d) {
  const ms = new Date(d) - Date.now();
  if (!(ms > 0)) return 'expired';
  const h = Math.floor(ms / 3600000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : h >= 1 ? `${h}h left` : `${Math.max(1, Math.round(ms / 60000))}m left`;
}

export default function RepairmanQuotationsPage() {
  const { token } = useSelector((s) => s.auth);
  const { openChat, selectChat } = useChat();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ quotations: [], counts: {}, pagination: { pages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 400);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { setPage(1); }, [status, term]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (status) params.status = status;
      if (term) params.q = term;
      const { data: res } = await axiosInstance.get('/chat/quotations', { params, headers: { Authorization: `Bearer ${token}` } });
      setData(res.data);
    } catch (error) {
      handleError(error);
    } finally {
      setLoading(false);
    }
  }, [token, page, status, term]);

  useEffect(() => { load(); }, [load]);

  const toChat = (item) => {
    if (!item.chatId) return;
    openChat();
    selectChat({ id: item.chatId, name: item.customerId?.name, avatar: item.customerId?.profilePicture });
  };

  const counts = data.counts || {};
  const rows = data.quotations || [];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Quotations</h1>
        <p className="text-sm text-gray-500">Every quotation you sent: from chat, and from accepted catalog booking requests.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id || 'all'} onClick={() => setStatus(t.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition ${status === t.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}>
            {t.label} <span className="opacity-70">({counts[t.count || t.id] || 0})</span>
          </button>
        ))}
      </div>

      <div className="relative max-w-md">
        <Icon icon="mdi:magnify" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by customer name…"
          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
      </div>

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-3">Sent</th>
              <th className="text-left px-4 py-3">Customer</th>
              <th className="text-left px-4 py-3">Repair</th>
              <th className="text-right px-4 py-3">Total</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">Loading…</td></tr>}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-500">No quotations here yet. You send them from a customer chat, or by accepting a booking request.</td></tr>
            )}
            {!loading && rows.map((item) => {
              const meta = STATUS_META[item.status] || STATUS_META.sent;
              const device = [nameOf(item.deviceInfo?.brand), nameOf(item.deviceInfo?.model)].filter(Boolean).join(' ');
              const services = (item.deviceInfo?.repairServices || []).map(nameOf).filter(Boolean).join(', ');
              const title = item.serviceDetails?.description?.split('\n')[0];
              const open = ['sent', 'viewed'].includes(item.status);
              return (
                <tr key={item._id} className="hover:bg-gray-50 align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-gray-600">{fmt(item.createdAt)}</td>
                  <td className="px-4 py-3">{item.customerId?.name || '—'}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900 max-w-[260px] truncate" title={services || title}>{services || title || 'Repair'}</p>
                    {device && <p className="text-xs text-gray-400">{device}</p>}
                    {item.serviceRequestId && <p className="text-[11px] text-primary-600">Catalog booking</p>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap font-semibold">
                    {formatCurrency(item.pricing?.totalAmount, item.pricing?.currency || 'TRY')}
                    {item.isPartRequired && <p className="text-[11px] text-gray-400 font-normal">incl. parts</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${meta.className}`}>
                      <Icon icon={meta.icon} width={13} /> {meta.label}
                    </span>
                    {open && item.validUntil && <p className="text-[11px] text-gray-500 mt-1">{timeLeft(item.validUntil)}</p>}
                    {item.status === 'rejected' && item.customerResponse && (
                      <p className="text-[11px] text-gray-500 mt-1 max-w-[180px] truncate" title={item.customerResponse}>“{item.customerResponse}”</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <a href={`/quotation/${item._id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-600 hover:underline mr-3">
                      View <Icon icon="mdi:open-in-new" width={14} />
                    </a>
                    {item.chatId && (
                      <button onClick={() => toChat(item)} className="inline-flex items-center gap-1 text-gray-700 hover:text-primary-600">
                        <Icon icon="mdi:chat-outline" width={16} /> Chat
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data.pagination?.pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">{data.pagination.total} quotations</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Previous</button>
            <span>Page {page} of {data.pagination.pages}</span>
            <button disabled={page >= data.pagination.pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
