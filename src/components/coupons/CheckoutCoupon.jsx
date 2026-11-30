"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import axiosInstance from "@/config/axiosInstance";
import { formatCurrency } from "@/helper/currencyFormatter";

/**
 * The coupon box of the checkout. The server works out the discount; `onChange` receives
 * { code, discount, total, percent } or null. The order itself is checked again when it is placed.
 */
export default function CheckoutCoupon({ shop, items, token, applied, onChange }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  // changes only when the products or quantities really change
  const signature = items.map((i) => `${i.productId}:${i.variantId}:${i.quantity}`).join("|");

  const check = useCallback(async (wanted) => {
    const lines = signature.split("|").filter(Boolean).map((part) => {
      const [productId, variantId, quantity] = part.split(":");
      return { productId, variantId, quantity: Number(quantity) };
    });
    setChecking(true);
    try {
      const { data } = await axiosInstance.post(
        "/coupons/preview",
        { shop, code: wanted, items: lines },
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
      );
      setError("");
      onChange(data.data);
      return true;
    } catch (err) {
      setError(err?.response?.data?.message || "Could not check the coupon. Please try again.");
      onChange(null);
      return false;
    } finally {
      setChecking(false);
    }
  }, [shop, signature, token, onChange]);

  // the order changed, or the customer signed in: the applied code is checked again
  useEffect(() => {
    if (applied?.code && signature) check(applied.code);
    // `applied` is left out on purpose: applying must not start another check
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, token]);

  const apply = async () => {
    const wanted = code.trim().toUpperCase();
    if (!wanted) {
      setError("Enter a coupon code");
      return;
    }
    if (await check(wanted)) {
      setCode("");
      toast.success(`Coupon ${wanted} applied`);
    }
  };

  return (
    <div className="mb-5 border-t pt-4">
      <p className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1.5">
        <Icon icon="mdi:ticket-percent-outline" className="text-base text-primary-500" /> Coupon code
      </p>
      {applied ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
          <div>
            <p className="text-sm font-bold text-emerald-700">{applied.code} · {applied.percent}% off</p>
            <p className="text-xs text-emerald-600">You save {formatCurrency(applied.discount)}</p>
          </div>
          <button type="button" onClick={() => { onChange(null); setError(""); }} className="text-xs font-bold text-red-500 hover:underline">
            Remove
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            value={code}
            maxLength={20}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }}
            placeholder="Enter code"
            className={`min-w-0 flex-1 h-10 px-3 rounded-xl border text-sm font-semibold focus:outline-none focus:border-primary-400 ${error ? "border-red-400" : "border-gray-200"}`}
          />
          <button type="button" onClick={apply} disabled={checking} className="h-10 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold disabled:opacity-60 flex items-center gap-1.5">
            {checking && <Icon icon="mdi:loading" className="animate-spin" />} Apply
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
    </div>
  );
}
