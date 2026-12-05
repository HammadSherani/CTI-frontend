'use client';

// Seller ads wallet: top up by card (iyzico secure form), see what is held for campaigns and the
// history. Campaigns are paid from this wallet, so no card is saved anywhere.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@iconify/react';
import { toast } from 'react-toastify';
import axiosInstance from '@/config/axiosInstance';
import { Link } from '@/i18n/navigation';
import { formatCurrency } from '@/helper/currencyFormatter';
import { errorText } from '@/helper/errorText';
import AdWalletTopUp from '@/components/seller/AdWalletTopUp';

const KIND = {
  topup: { label: 'Top-up', icon: 'mdi:wallet-plus-outline', cls: 'text-green-700 bg-green-50', sign: '+' },
  reserve: { label: 'Held for campaign', icon: 'mdi:lock-outline', cls: 'text-amber-700 bg-amber-50', sign: '−' },
  release: { label: 'Returned', icon: 'mdi:lock-open-variant-outline', cls: 'text-blue-700 bg-blue-50', sign: '+' },
  spend: { label: 'Spent on ads', icon: 'mdi:bullhorn-outline', cls: 'text-slate-700 bg-slate-100', sign: '' },
};
const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

const clearParam = (name) => {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, '', url.pathname + (url.search || ''));
  } catch {
    /* ignore */
  }
};

export default function AdsWalletPage() {
  const { token } = useSelector((s) => s.auth);
  const searchParams = useSearchParams();
  const returnedTopup = searchParams.get('topup');
  const wantedAmount = Number(searchParams.get('amount')) || 0;

  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTopUp, setShowTopUp] = useState(false);
  const [returnState, setReturnState] = useState(null); // { status, message }
  const [cards, setCards] = useState([]);
  const [removing, setRemoving] = useState(null);
  const askedOnce = useRef(false);

  const headers = { Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [w, c] = await Promise.all([
        axiosInstance.get('/seller/ads/wallet', { headers: { Authorization: `Bearer ${token}` } }),
        axiosInstance.get('/seller/ads/payment/methods', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null),
      ]);
      setWallet(w.data.data);
      setCards(c?.data?.data || []);
    } catch (err) {
      toast.error(errorText(err, 'Failed to load your ads wallet'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  // came here to add money for a campaign: open the top-up straight away
  useEffect(() => {
    if (wantedAmount > 0 && !returnedTopup && !askedOnce.current) {
      askedOnce.current = true;
      setShowTopUp(true);
    }
  }, [wantedAmount, returnedTopup]);

  // back from iyzico: ask the server for the result
  useEffect(() => {
    if (!returnedTopup || !token) return undefined;
    if (!/^[a-f0-9]{24}$/i.test(returnedTopup)) {
      setReturnState({ status: 'error', message: 'We could not check your top-up. Please refresh the page.' });
      clearParam('topup');
      return undefined;
    }
    let stopped = false;
    let timer;
    let tries = 0;
    setReturnState({ status: 'verifying' });
    const poll = async () => {
      try {
        const { data } = await axiosInstance.get(`/seller/ads/wallet/topup/${returnedTopup}`, { headers: { Authorization: `Bearer ${token}` } });
        if (stopped) return;
        const r = data?.data;
        if (r?.status === 'verifying' && ++tries < 20) { timer = setTimeout(poll, 3000); return; }
        if (r?.status === 'completed') {
          toast.success(`${formatCurrency(r.amount)} added to your ads wallet`);
          setReturnState(null);
        } else {
          setReturnState({ status: r?.status || 'error', message: r?.message });
        }
        clearParam('topup');
        load();
      } catch (err) {
        if (!stopped) setReturnState({ status: 'error', message: errorText(err, 'We could not check your top-up.') });
      }
    };
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [returnedTopup, token, load]);

  const removeCard = async (id) => {
    setRemoving(id);
    try {
      await axiosInstance.delete(`/seller/ads/payment/methods/${id}`, { headers });
      toast.success('Saved card removed');
      setCards((list) => list.filter((c) => c._id !== id));
    } catch (err) {
      toast.error(errorText(err, 'Could not remove the card'));
    } finally {
      setRemoving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary-600" />
      </div>
    );
  }

  const w = wallet || { balance: 0, reserved: 0, totalSpent: 0, totalTopUp: 0, history: [], campaigns: [] };
  const tiles = [
    { label: 'Available', value: w.balance, icon: 'mdi:wallet-outline', cls: 'text-primary-700 bg-primary-50' },
    { label: 'Held for campaigns', value: w.reserved, icon: 'mdi:lock-outline', cls: 'text-amber-700 bg-amber-50' },
    { label: 'Spent on ads', value: w.totalSpent, icon: 'mdi:bullhorn-outline', cls: 'text-slate-700 bg-slate-100' },
    { label: 'Topped up', value: w.totalTopUp, icon: 'mdi:credit-card-check-outline', cls: 'text-green-700 bg-green-50' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <div className="bg-white border-b border-slate-100 px-6 py-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900">Ads Wallet</h1>
            <p className="text-sm text-slate-500 mt-1">Top up once, and your campaigns are paid from here. Your card is never saved.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/seller/ads" className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50">My campaigns</Link>
            <button onClick={() => setShowTopUp(true)} className="px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold flex items-center gap-2">
              <Icon icon="mdi:plus" className="w-4 h-4" /> Top up
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-6">
        {returnState && (
          <div className={`flex items-start gap-3 rounded-2xl px-5 py-4 border text-sm ${returnState.status === 'verifying' ? 'bg-blue-50 border-blue-200 text-blue-800' : returnState.status === 'failed' || returnState.status === 'error' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
            <Icon icon={returnState.status === 'verifying' ? 'mdi:loading' : 'mdi:information-outline'} className={`text-xl flex-shrink-0 mt-0.5 ${returnState.status === 'verifying' ? 'animate-spin' : ''}`} />
            <div className="flex-1">
              <p className="font-semibold">{returnState.status === 'verifying' ? 'Confirming your payment…' : 'Top-up'}</p>
              {returnState.message && <p>{returnState.message}</p>}
              {returnState.status === 'verifying' && <p>Please do not pay again.</p>}
            </div>
            {returnState.status !== 'verifying' && (
              <button type="button" onClick={() => setReturnState(null)} aria-label="Close" className="opacity-60 hover:opacity-100"><Icon icon="mdi:close" className="text-lg" /></button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {tiles.map((t) => (
            <div key={t.label} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${t.cls}`}><Icon icon={t.icon} className="w-5 h-5" /></div>
              <p className="text-xs text-slate-500 font-medium">{t.label}</p>
              <p className="text-xl font-black text-slate-900 mt-0.5">{formatCurrency(t.value)}</p>
            </div>
          ))}
        </div>

        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-blue-800 flex gap-3">
          <Icon icon="mdi:information-outline" className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            When you submit a campaign, its total budget is held from your available balance. Clicks are paid from that budget.
            When the campaign ends (budget used, end date reached or you delete it), whatever it did not spend comes back to your available balance.
            A campaign the admin rejects gets its whole budget back.
          </div>
        </div>

        {w.campaigns?.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm">
            <h2 className="px-5 pt-5 pb-3 font-bold text-slate-900">Campaigns holding money</h2>
            <div className="divide-y divide-slate-100">
              {w.campaigns.map((c) => (
                <Link key={c._id} href={`/seller/ads/${c._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 text-sm">
                  <span className="font-medium text-slate-800">{c.name} <span className="text-xs text-slate-400 capitalize">· {String(c.status).replace('_', ' ')}</span></span>
                  <span className="text-slate-600">{formatCurrency(c.spentBudget || 0)} spent of {formatCurrency(c.reservedAmount)}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <h2 className="px-5 pt-5 pb-3 font-bold text-slate-900">History</h2>
          {w.history?.length ? (
            <div className="divide-y divide-slate-100">
              {w.history.map((h, i) => {
                const k = KIND[h.type] || KIND.spend;
                return (
                  <div key={i} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${k.cls}`}><Icon icon={k.icon} className="w-4 h-4" /></span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800">{k.label}</p>
                      <p className="text-xs text-slate-400 truncate">{h.note} · {fmtDate(h.at)}</p>
                    </div>
                    <span className="font-bold text-slate-900 whitespace-nowrap">{k.sign}{formatCurrency(h.amount)}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-5 pb-6 text-sm text-slate-500">No activity yet. Top up your wallet to start a campaign.</p>
          )}
        </section>

        {cards.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <h2 className="font-bold text-slate-900">Previously saved cards</h2>
            <p className="text-xs text-slate-500 mb-3">Cards are not used for new campaigns any more. You can remove them.</p>
            <div className="space-y-2">
              {cards.map((c) => (
                <div key={c._id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm">
                  <span className="capitalize">{c.brand} •••• {c.last4}</span>
                  <button onClick={() => removeCard(c._id)} disabled={removing === c._id} className="text-red-600 hover:underline text-xs font-semibold disabled:opacity-50">
                    {removing === c._id ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {showTopUp && (
        <AdWalletTopUp
          token={token}
          initialAmount={wantedAmount || ''}
          min={w.minTopUp || 10}
          max={w.maxTopUp || 50000}
          onClose={() => setShowTopUp(false)}
        />
      )}
    </div>
  );
}
