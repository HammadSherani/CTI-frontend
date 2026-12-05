'use client';

// Tops up the seller's ads wallet. The seller picks an amount; the card is entered in iyzico's
// secure form (3D Secure), so card details never reach our servers and nothing is saved.
// After paying, iyzico sends the seller back to the ads wallet page.
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Icon } from '@iconify/react';
import axiosInstance from '@/config/axiosInstance';
import IyzicoCheckoutForm from '@/components/payment/IyzicoCheckoutForm';
import { formatCurrency } from '@/helper/currencyFormatter';

const QUICK = [100, 250, 500, 1000];

export default function AdWalletTopUp({ token, initialAmount = '', min = 10, max = 50000, onClose }) {
  const { locale } = useParams();
  const [amount, setAmount] = useState(initialAmount ? String(Math.ceil(initialAmount)) : '');
  const [formContent, setFormContent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');

  const value = Number(amount);
  const valid = value >= min && value <= max;

  const start = async () => {
    if (!valid) { setProblem(`Enter an amount between ${min} and ${max} TRY`); return; }
    setLoading(true);
    setProblem('');
    try {
      const { data } = await axiosInstance.post('/seller/ads/wallet/topup', { amount: value, locale },
        { headers: { Authorization: `Bearer ${token}` } });
      if (data?.data?.alreadyPaid) {
        window.location.assign(`${window.location.pathname}?topup=${data.data.topupId}`);
        return;
      }
      setFormContent(data.data.checkoutFormContent);
    } catch (err) {
      setProblem(err?.response?.data?.message || 'The secure payment form could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Icon icon="mdi:wallet-plus-outline" className="w-5 h-5 text-primary-600" /> Top up ads wallet
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <Icon icon="mdi:close" className="w-5 h-5" />
          </button>
        </div>

        {formContent ? (
          <>
            <p className="text-sm text-slate-600 mb-3">Pay <span className="font-bold">{formatCurrency(value)}</span> by card. It is added to your ads wallet right after the payment.</p>
            <IyzicoCheckoutForm content={formContent} />
            <button type="button" onClick={() => setFormContent(null)} className="mt-3 text-sm text-slate-500 hover:text-slate-700 underline">
              Change the amount
            </button>
          </>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Amount (TRY)</label>
              <input
                type="number"
                min={min}
                max={max}
                step="1"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setProblem(''); }}
                placeholder={`${min} – ${max}`}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary-300"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q} type="button" onClick={() => { setAmount(String(q)); setProblem(''); }}
                  className={`px-3 py-1.5 rounded-full text-sm font-semibold border ${Number(amount) === q ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                  {formatCurrency(q)}
                </button>
              ))}
            </div>
            {problem && <p className="bg-red-50 border border-red-100 rounded-xl px-3 py-2.5 text-xs font-semibold text-red-700">{problem}</p>}
            <button type="button" onClick={start} disabled={loading || !amount}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 rounded-xl text-sm disabled:opacity-60 flex items-center justify-center gap-2">
              {loading ? <><Icon icon="mdi:loading" className="animate-spin" /> Loading the secure payment form…</> : <>Continue to secure payment{valid ? ` · ${formatCurrency(value)}` : ''}</>}
            </button>
            <p className="text-[11px] text-slate-500 flex gap-1.5">
              <Icon icon="mdi:shield-lock-outline" className="w-4 h-4 flex-shrink-0 text-green-600" />
              You enter your card in iyzico&apos;s secure form and confirm with your bank (3D Secure). Your card is never stored by us.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
