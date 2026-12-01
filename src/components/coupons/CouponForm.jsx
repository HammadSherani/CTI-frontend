"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import axiosInstance from "@/config/axiosInstance";
import { formatCurrency } from "@/helper/currencyFormatter";

const day = (value) => (value ? new Date(value).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }) : "");
const today = () => day(new Date());
const randomCode = () => `SAVE${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

// the server checks the same rules
function problems(form, coupon) {
  const e = {};
  if (!form.code) e.code = "Coupon code is required";
  else if (!/^[A-Z0-9_-]{3,20}$/.test(form.code)) e.code = "Use 3 to 20 letters (A-Z), numbers, - or _ without spaces";
  const percent = Number(form.discountPercent);
  if (form.discountPercent === "") e.discountPercent = "Discount percentage is required";
  else if (!Number.isInteger(percent) || percent < 1 || percent > 90) e.discountPercent = "Discount must be a whole number from 1 to 90";
  if (!form.products.length) e.products = "Select at least one product";
  if (form.expiresAt && form.expiresAt < today() && form.expiresAt !== day(coupon?.expiresAt)) e.expiresAt = "End date cannot be in the past";
  else if (form.expiresAt && form.startsAt && form.expiresAt < form.startsAt) e.expiresAt = "End date must be after the start date";
  if (form.startsAt && form.startsAt < today() && form.startsAt !== day(coupon?.startsAt)) e.startsAt = "Start date cannot be in the past";
  const whole = (value) => value === "" || (Number.isInteger(Number(value)) && Number(value) >= 1);
  if (!whole(form.usageLimit)) e.usageLimit = "Total uses must be a whole number of 1 or more";
  if (!whole(form.perUserLimit)) e.perUserLimit = "Uses per customer must be a whole number of 1 or more";
  if (form.minOrderAmount !== "" && !(Number(form.minOrderAmount) >= 0)) e.minOrderAmount = "Minimum amount cannot be negative";
  if (!e.usageLimit && !e.perUserLimit && form.usageLimit !== "" && Number(form.perUserLimit || 1) > Number(form.usageLimit)) e.perUserLimit = "Uses per customer cannot be more than the total uses";
  if (!e.usageLimit && form.usageLimit !== "" && Number(form.usageLimit) < (coupon?.usedCount || 0)) e.usageLimit = `This coupon has already been used ${coupon.usedCount} times`;
  return e;
}

const Field = ({ label, error, hint, children }) => (
  <div>
    <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
    {children}
    {error ? <p className="text-red-500 text-xs mt-1">{error}</p> : hint && <p className="text-gray-400 text-[11px] mt-1">{hint}</p>}
  </div>
);

const inputClass = (error) =>
  `w-full h-11 px-3 rounded-xl border text-sm focus:outline-none focus:border-primary-500 ${error ? "border-red-400 bg-red-50/40" : "border-gray-200"}`;

export default function CouponForm({ base, shop, isAdmin, coupon, token, onClose, onSaved }) {
  const [form, setForm] = useState({
    code: coupon?.code || "",
    discountPercent: coupon?.discountPercent ?? "",
    products: (coupon?.products || []).map(String),
    startsAt: day(coupon?.startsAt),
    expiresAt: day(coupon?.expiresAt),
    usageLimit: coupon?.usageLimit ?? "",
    perUserLimit: coupon?.perUserLimit ?? 1,
    minOrderAmount: coupon?.minOrderAmount || "",
  });
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axiosInstance
      .get(`${base}/products`, { params: { shop }, headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        const list = data.data || [];
        setProducts(list);
        // a product removed since the coupon was made drops out of the selection
        setForm((f) => ({ ...f, products: f.products.filter((id) => list.some((p) => p._id === id)) }));
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Could not load the products. Please try again."))
      .finally(() => setLoading(false));
  }, [base, shop, token]);

  const shown = useMemo(
    () => products.filter((p) => p.title?.toLowerCase().includes(search.trim().toLowerCase())),
    [products, search]
  );
  const allShown = shown.length > 0 && shown.every((p) => form.products.includes(p._id));

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: "" }));
  };
  const toggle = (id) =>
    set("products", form.products.includes(id) ? form.products.filter((x) => x !== id) : [...form.products, id]);
  const toggleAll = () => {
    const ids = shown.map((p) => p._id);
    set("products", allShown ? form.products.filter((id) => !ids.includes(id)) : [...new Set([...form.products, ...ids])]);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const found = problems(form, coupon);
    if (Object.keys(found).length) {
      setErrors(found);
      toast.error(Object.values(found)[0]);
      return;
    }
    setSaving(true);
    try {
      const options = { headers: { Authorization: `Bearer ${token}` } };
      const body = { ...form, shop };
      const { data } = coupon
        ? await axiosInstance.put(`${base}/${coupon._id}`, body, options)
        : await axiosInstance.post(base, body, options);
      toast.success(data.message);
      onSaved();
    } catch (err) {
      const fields = err?.response?.data?.errors;
      if (fields) setErrors(fields);
      toast.error(err?.response?.data?.message || "Could not save the coupon. Please check your internet connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3">
      <form onSubmit={submit} noValidate className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">{coupon ? "Edit Coupon" : "Create Coupon"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 hover:bg-gray-100 rounded-xl">
            <Icon icon="mdi:close" className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Coupon code *" error={errors.code} hint="Customers type this at checkout">
              <div className="flex gap-2">
                <input
                  value={form.code}
                  maxLength={20}
                  onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
                  placeholder="e.g. SAVE10"
                  className={`${inputClass(errors.code)} font-bold tracking-wide`}
                />
                <button type="button" onClick={() => set("code", randomCode())} className="px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold whitespace-nowrap">
                  Generate
                </button>
              </div>
            </Field>
            <Field
              label="Discount (%) *"
              error={errors.discountPercent}
              hint={isAdmin ? "Taken off each selected product of the platform" : "Taken off each selected product, from your earnings"}
            >
              <input type="number" min={1} max={90} value={form.discountPercent} onChange={(e) => set("discountPercent", e.target.value)} placeholder="10" className={inputClass(errors.discountPercent)} />
            </Field>
            <Field label="Start date" error={errors.startsAt} hint="Empty: starts now">
              <input type="date" min={today()} value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={inputClass(errors.startsAt)} />
            </Field>
            <Field label="End date" error={errors.expiresAt} hint="Empty: no end. Valid until the end of this day">
              <input type="date" min={today()} value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} className={inputClass(errors.expiresAt)} />
            </Field>
            <Field label="Total uses" error={errors.usageLimit} hint="How many orders may use it. With 1 per customer, this is the number of customers. Empty: no limit">
              <input type="number" min={1} value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={inputClass(errors.usageLimit)} />
            </Field>
            <Field label="Uses per customer" error={errors.perUserLimit}>
              <input type="number" min={1} value={form.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className={inputClass(errors.perUserLimit)} />
            </Field>
            <Field label="Minimum amount (TRY)" error={errors.minOrderAmount} hint="Value of the selected products needed. Empty: none">
              <input type="number" min={0} value={form.minOrderAmount} onChange={(e) => set("minOrderAmount", e.target.value)} className={inputClass(errors.minOrderAmount)} />
            </Field>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gray-600">Products * ({form.products.length} selected)</label>
              {shown.length > 0 && (
                <button type="button" onClick={toggleAll} className="text-xs font-bold text-primary-600 hover:underline">
                  {allShown ? "Unselect all" : "Select all"}
                </button>
              )}
            </div>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." className={`${inputClass()} mb-2`} />
            <div className={`border rounded-xl max-h-64 overflow-y-auto divide-y ${errors.products ? "border-red-400" : "border-gray-200"}`}>
              {loading ? (
                <p className="p-4 text-sm text-gray-400 flex items-center gap-2"><Icon icon="mdi:loading" className="animate-spin" /> Loading products...</p>
              ) : shown.length === 0 ? (
                <p className="p-4 text-sm text-gray-400">{products.length ? "No product matches your search" : `You have no ${shop === "refurbished" ? "approved refurbished" : "marketplace"} products yet`}</p>
              ) : (
                shown.map((p) => (
                  <label key={p._id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50">
                    <input type="checkbox" checked={form.products.includes(p._id)} onChange={() => toggle(p._id)} className="w-4 h-4 accent-orange-500" />
                    {p.image
                      ? <img src={p.image} alt="" className="w-9 h-9 rounded-lg object-cover border" />
                      : <span className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center"><Icon icon="mdi:image-outline" className="text-gray-400" /></span>}
                    <span className="flex-1 text-sm text-gray-800 line-clamp-1">
                      {p.title}
                      {!p.isActive && <span className="ml-2 text-[10px] font-bold text-gray-400 uppercase">inactive</span>}
                    </span>
                    {p.price > 0 && <span className="text-xs font-semibold text-gray-500">{formatCurrency(p.price)}</span>}
                  </label>
                ))
              )}
            </div>
            {errors.products && <p className="text-red-500 text-xs mt-1">{errors.products}</p>}
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 py-3 text-sm font-medium bg-gray-100 rounded-2xl hover:bg-gray-200">Cancel</button>
          <button type="submit" disabled={saving} className="flex-1 py-3 text-sm font-medium text-white bg-primary-600 rounded-2xl hover:bg-primary-700 disabled:opacity-60 flex items-center justify-center gap-2">
            {saving && <Icon icon="mdi:loading" className="animate-spin" />}
            {coupon ? "Save Changes" : "Create Coupon"}
          </button>
        </div>
      </form>
    </div>
  );
}
