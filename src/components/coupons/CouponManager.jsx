"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import axiosInstance from "@/config/axiosInstance";
import { DataTable } from "@/components/partials/admin/ecom/DataTable";
import { formatCurrency } from "@/helper/currencyFormatter";
import CouponForm from "./CouponForm";

const STATES = {
  active: ["Active", "bg-green-100 text-green-700"],
  scheduled: ["Not started", "bg-blue-100 text-blue-700"],
  expired: ["Expired", "bg-gray-100 text-gray-600"],
  used_up: ["Limit reached", "bg-amber-100 text-amber-700"],
  off: ["Switched off", "bg-red-100 text-red-600"],
};
const date = (value) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Europe/Istanbul" });

/** Coupon list of one shop: for a seller their own, for the admin everyone's. */
export default function CouponManager({ role = "seller", shop }) {
  const { token } = useSelector((s) => s.auth);
  const isAdmin = role === "admin";
  const base = isAdmin ? "/admin/coupons" : "/seller/coupons";
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // {} to create, { coupon } to edit
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState("");

  const options = useCallback(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get(base, { params: { shop }, ...options() });
      setCoupons(data.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not load the coupons. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [base, shop, options]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const act = async (coupon, request) => {
    setBusy(coupon._id);
    try {
      const { data } = await request();
      toast.success(data.message);
      setRemoving(null);
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "The request failed. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const copy = (code) =>
    navigator.clipboard?.writeText(code).then(() => toast.success("Code copied"), () => toast.error("Could not copy the code"));

  const columns = [
    {
      key: "code",
      header: "Code",
      cell: (row) => (
        <button type="button" onClick={() => copy(row.code)} title="Copy code" className="flex items-center gap-1.5 font-bold text-sm text-gray-900 tracking-wide">
          {row.code}
          <Icon icon="mdi:content-copy" className="w-3.5 h-3.5 text-gray-400" />
        </button>
      ),
    },
    {
      key: "discountPercent",
      header: "Discount",
      cell: (row) => (
        <div>
          <p className="text-sm font-bold text-emerald-600">{row.discountPercent}%</p>
          {row.minOrderAmount > 0 && <p className="text-[11px] text-gray-400">from {formatCurrency(row.minOrderAmount)}</p>}
        </div>
      ),
    },
    ...(isAdmin ? [{ key: "owner", header: "Made by", cell: (row) => <span className="text-sm text-gray-700">{row.owner}</span> }] : []),
    { key: "products", header: "Products", cell: (row) => <span className="text-sm text-gray-700">{row.products?.length || 0}</span> },
    {
      key: "usedCount",
      header: "Used",
      cell: (row) => (
        <div>
          <p className="text-sm text-gray-700">{row.usedCount} / {row.usageLimit || "∞"}</p>
          <p className="text-[11px] text-gray-400">{row.customerCount ?? 0} customer(s) · {row.perUserLimit} each</p>
        </div>
      ),
    },
    {
      key: "validity",
      header: "Validity",
      cell: (row) => (
        <span className="text-xs text-gray-600 whitespace-nowrap">
          {row.startsAt ? date(row.startsAt) : "Now"} – {row.expiresAt ? date(row.expiresAt) : "No end"}
        </span>
      ),
    },
    {
      key: "state",
      header: "Status",
      cell: (row) => {
        const [label, style] = STATES[row.state] || STATES.off;
        return <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${style}`}>{row.blockedByAdmin ? "Switched off by admin" : label}</span>;
      },
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => {
        const locked = !isAdmin && row.blockedByAdmin;
        return (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={locked || busy === row._id}
              onClick={() => act(row, () => axiosInstance.patch(`${base}/${row._id}/toggle`, {}, options()))}
              title={row.isActive ? "Switch off" : "Switch on"}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all disabled:opacity-40 ${row.isActive ? "bg-green-500" : "bg-gray-300"}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-all ${row.isActive ? "translate-x-6" : "translate-x-1"}`} />
            </button>
            {row.canEdit && (
              <button type="button" onClick={() => setForm({ coupon: row })} title="Edit" className="p-2 hover:bg-blue-50 rounded-xl text-blue-600">
                <Icon icon="mdi:pencil-outline" className="w-4 h-4" />
              </button>
            )}
            <button type="button" disabled={locked} onClick={() => setRemoving(row)} title="Delete" className="p-2 hover:bg-red-50 rounded-xl text-red-600 disabled:opacity-40">
              <Icon icon="mdi:delete-outline" className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-gray-500">
          {isAdmin
            ? "Your coupons work only on the platform's own products. You can also switch off or delete a seller's coupon."
            : "The discount comes out of your earnings, only on the products you select."}
        </p>
        <button type="button" onClick={() => setForm({})} className="h-11 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap">
          <Icon icon="mdi:plus" className="w-5 h-5" /> Create Coupon
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-gray-200/60 p-4 sm:p-6 shadow-sm">
        <DataTable
          data={coupons}
          columns={columns}
          loading={loading}
          emptyIcon="mdi:ticket-percent-outline"
          emptyTitle="No coupons yet"
          emptyDescription="Create a code, choose a percentage and select the products it works on."
        />
      </div>

      {form && (
        <CouponForm
          base={base}
          shop={shop}
          isAdmin={isAdmin}
          coupon={form.coupon}
          token={token}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); load(); }}
        />
      )}

      {removing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-gray-900">Delete coupon {removing.code}?</h3>
            <p className="text-sm text-gray-500 mt-1">Customers can no longer use it. Orders already placed keep their discount.</p>
            <div className="flex justify-end gap-3 mt-5">
              <button type="button" onClick={() => setRemoving(null)} className="px-5 py-2 text-sm bg-gray-100 rounded-xl hover:bg-gray-200">Cancel</button>
              <button
                type="button"
                disabled={busy === removing._id}
                onClick={() => act(removing, () => axiosInstance.delete(`${base}/${removing._id}`, options()))}
                className="px-5 py-2 text-sm text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-60"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
