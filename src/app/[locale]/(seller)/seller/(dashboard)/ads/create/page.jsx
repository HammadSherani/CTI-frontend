'use client';

import { formatCurrency, getCurrencySymbol } from "@/helper/currencyFormatter";
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useRouter, Link } from '@/i18n/navigation';
import { Icon } from '@iconify/react';
import axiosInstance from '@/config/axiosInstance';
import { toast } from 'react-toastify';
import Image from 'next/image';
import { errorText } from "@/helper/errorText";

/* ── helpers ─────────────────────────────────────────────────────── */
const today    = () => new Date().toISOString().split('T')[0];
const fmtMoney = (n) => formatCurrency(n);

/* ── Main create page ────────────────────────────────────────────── */
export default function CreateAdCampaignPage() {
  const router    = useRouter();
  const { token } = useSelector((s) => s.auth);

  const [type,               setType]               = useState('sponsored_product');
  const [name,               setName]               = useState('');
  const [storeTagline,       setStoreTagline]       = useState('');
  const [startDate,          setStartDate]          = useState('');
  const [dailyBudget,        setDailyBudget]        = useState('');
  const [totalBudget,        setTotalBudget]        = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [bannerFile,         setBannerFile]         = useState(null);
  const [bannerPreview,      setBannerPreview]      = useState('');

  const [products,       setProducts]       = useState([]);
  const [settings,       setSettings]       = useState({ minDailyBudget: 1, minTotalBudget: 5, costPerClick: 0.10, costPerThousandImpressions: 1.00 });
  const [wallet,   setWallet]   = useState({ balance: 0, reserved: 0 });

  const [loadingData,   setLoadingData]   = useState(true);
  const [submitting,    setSubmitting]    = useState(false);
  const [formErrors,    setFormErrors]   = useState({});
  const [productSearch, setProductSearch] = useState('');
  const fileInputRef = useRef(null);

  const headers = { Authorization: `Bearer ${token}` };

  const fetchData = useCallback(async () => {
    try {
      const [prodRes, settRes, walletRes] = await Promise.all([
        axiosInstance.get('/seller/product?limit=200', { headers }),
        axiosInstance.get('/seller/ads/settings',      { headers }),
        axiosInstance.get('/seller/ads/wallet',        { headers }),
      ]);
      if (prodRes.data?.success) setProducts(prodRes.data.data || []);
      if (settRes.data?.success) setSettings(settRes.data.data);
      if (walletRes.data?.success) setWallet(walletRes.data.data);
    } catch (err) {
      toast.error(errorText(err, 'Failed to load campaign data'));
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => { if (token) fetchData(); }, [token, fetchData]);

  const handleBannerChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Banner must be under 2MB'); return; }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
    setFormErrors((err) => ({ ...err, banner: '' }));
  };

  const toggleProduct = (id) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
    setFormErrors((err) => ({ ...err, products: '' }));
  };

  const filteredProducts = products.filter((p) =>
    (p.title || p.name || '')?.toLowerCase().includes(productSearch.toLowerCase())
  );

  const validate = () => {
    const errs = {};
    if (!name.trim())                                            errs.name        = 'Campaign name is required';
    else if (name.trim().length < 3)                             errs.name        = 'Name must be at least 3 characters';
    if (!startDate)                                              errs.startDate   = 'Start date is required';
    if (startDate && startDate < today())                        errs.startDate   = 'Start date cannot be in the past';

    const daily = parseFloat(dailyBudget);
    const total = parseFloat(totalBudget);
    if (!dailyBudget)                                            errs.dailyBudget = 'Daily budget is required';
    else if (isNaN(daily) || daily < settings.minDailyBudget)   errs.dailyBudget = `Minimum daily budget is ${fmtMoney(settings.minDailyBudget)}`;

    if (!totalBudget)                                            errs.totalBudget = 'Total budget is required';
    else if (isNaN(total) || total < settings.minTotalBudget)   errs.totalBudget = `Minimum total budget is ${fmtMoney(settings.minTotalBudget)}`;

    if (!isNaN(daily) && !isNaN(total) && daily > total)        errs.dailyBudget = 'Daily budget cannot exceed total budget';

    if (type === 'sponsored_product' && selectedProductIds.length === 0)
      errs.products = 'Select at least one product';
    if (type === 'sponsored_store' && !bannerFile)
      errs.banner   = 'Store banner is required';

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) { toast.error('Please fix the errors above'); return; }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('type',            type);
      fd.append('name',            name.trim());
      fd.append('startDate',       startDate);
      fd.append('dailyBudget',     dailyBudget);
      fd.append('totalBudget',     totalBudget);

      if (type === 'sponsored_product') {
        selectedProductIds.forEach((id) => fd.append('productIds[]', id));
      } else {
        if (storeTagline) fd.append('storeTagline', storeTagline);
        if (bannerFile)   fd.append('banner', bannerFile);
      }

      const { data } = await axiosInstance.post('/seller/ads/campaigns', fd, { headers: { ...headers, "Content-Type": undefined } });
      if (!data.success) throw new Error(data.message);

      try {
        // the total budget is held from the ads wallet
        await axiosInstance.post(`/seller/ads/campaigns/${data.data._id}/submit`, {}, { headers });
      } catch (submitErr) {
        if (submitErr?.response?.status === 402) {
          const needed = submitErr.response.data?.data?.needed;
          toast.info('Campaign saved as a draft. Top up your ads wallet, then submit it from My Ads.', { autoClose: 8000 });
          router.push(needed ? `/seller/ads/payment?amount=${Math.ceil(needed)}` : '/seller/ads/payment');
          return;
        }
        throw submitErr;
      }
      toast.success('Campaign submitted for admin approval!');
      router.push('/seller/ads');
    } catch (err) {
      toast.error(err?.response?.data?.message || err.message || 'Failed to create campaign');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Icon icon="svg-spinners:3-dots-fade" className="w-10 h-10 text-primary-600" />
      </div>
    );
  }

  const daily = parseFloat(dailyBudget) || 0;
  const total = parseFloat(totalBudget) || 0;
  const cpc   = settings.costPerClick || 0.10;
  const estDays = daily > 0 && total > 0 ? Math.ceil(total / daily) : 0;
  const estClicksPerDay = daily > 0 && cpc > 0 ? Math.floor(daily / cpc) : 0;

  const ErrMsg = ({ field }) => formErrors[field] ? (
    <p className="text-red-500 text-[11px] mt-1.5 flex items-center gap-1">
      <Icon icon="mdi:alert-circle" className="w-3.5 h-3.5 flex-shrink-0" />{formErrors[field]}
    </p>
  ) : null;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 sticky top-0 z-10 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="w-9 h-9 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center justify-center transition-colors"
          >
            <Icon icon="mdi:arrow-left" className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-xl font-black text-slate-900">Create Ad Campaign</h1>
            <p className="text-xs text-slate-400">New campaign will be reviewed before going live</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">

          {/* ── 1. Campaign Type ── */}
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
            <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Icon icon="mdi:bullseye-arrow" className="text-primary-600 w-5 h-5" />
              Campaign Objective
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'sponsored_product', icon: 'mdi:package-variant-closed', title: 'Sponsored Products', desc: 'Promote specific products in search results & category pages.' },
                { value: 'sponsored_store',   icon: 'mdi:storefront-outline',      title: 'Sponsored Store',    desc: 'Promote your entire store with a custom banner.' },
              ].map((opt) => (
                <div
                  key={opt.value}
                  onClick={() => { setType(opt.value); setSelectedProductIds([]); setBannerFile(null); setBannerPreview(''); }}
                  className={`cursor-pointer rounded-2xl border-2 p-4 transition-all ${
                    type === opt.value
                      ? 'border-primary-600 bg-primary-50'
                      : 'border-slate-100 hover:border-primary-200'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 bg-primary-100 text-primary-600 rounded-xl flex items-center justify-center">
                      <Icon icon={opt.icon} className="w-4.5 h-4.5" />
                    </div>
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 ${type === opt.value ? 'border-primary-600' : 'border-slate-300'}`}>
                      {type === opt.value && <div className="w-2 h-2 rounded-full bg-primary-600" />}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{opt.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── 2. General Info ── */}
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Icon icon="mdi:card-text-outline" className="text-primary-600 w-5 h-5" />
              Campaign Details
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Campaign Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setFormErrors((er) => ({ ...er, name: '' })); }}
                placeholder="e.g. Summer Electronics Promo"
                maxLength={100}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400 ${formErrors.name ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'}`}
              />
              <div className="flex items-start justify-between">
                <ErrMsg field="name" />
                <span className="text-[10px] text-slate-400 ml-auto mt-1">{name.length}/100</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                min={today()}
                onChange={(e) => { setStartDate(e.target.value); setFormErrors((er) => ({ ...er, startDate: '' })); }}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400 ${formErrors.startDate ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'}`}
              />
              <ErrMsg field="startDate" />
              <p className="text-[10px] text-slate-400 mt-1">Campaign runs until budget is fully spent — no end date needed.</p>
            </div>
          </section>

          {/* ── 3. Creative ── */}
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Icon icon="mdi:palette-outline" className="text-primary-600 w-5 h-5" />
              {type === 'sponsored_product' ? 'Select Products' : 'Store Creative'}
            </h2>

            {type === 'sponsored_product' ? (
              <>
                <div className="relative">
                  <Icon icon="mdi:magnify" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400"
                  />
                </div>

                {selectedProductIds.length > 0 && (
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-primary-600 font-semibold">{selectedProductIds.length} product{selectedProductIds.length > 1 ? 's' : ''} selected</span>
                    <button type="button" onClick={() => setSelectedProductIds([])} className="text-red-400 hover:text-red-600">Clear all</button>
                  </div>
                )}

                <div className={`max-h-56 overflow-y-auto rounded-xl border divide-y ${formErrors.products ? 'border-red-300' : 'border-slate-200'}`}>
                  {filteredProducts.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-400">
                      {products.length === 0 ? 'No products in your store yet.' : 'No products match your search.'}
                    </div>
                  ) : filteredProducts.map((prod) => {
                    const selected = selectedProductIds.includes(prod._id);
                    const defaultVariant = prod.variants?.find(v => v.isDefault) || prod.variants?.[0];
                    const displayPrice = defaultVariant?.sellingPrice || defaultVariant?.price || 0;
                    const mainImage = prod.images?.[0]?.url || defaultVariant?.images?.[0]?.url;
                    const prodTitle = prod.title || prod.name || 'Untitled Product';
                    return (
                      <label
                        key={prod._id}
                        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${selected ? 'bg-primary-50' : 'hover:bg-slate-50'}`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleProduct(prod._id)}
                          className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                        />
                        <div className="w-9 h-9 relative rounded-lg bg-slate-100 overflow-hidden flex-shrink-0">
                          {mainImage ? (
                            <Image src={mainImage} alt={prodTitle} fill className="object-cover" />
                          ) : (
                            <Icon icon="mdi:image-outline" className="w-4 h-4 absolute inset-0 m-auto text-slate-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{prodTitle}</p>
                          <p className="text-xs text-slate-500">{formatCurrency(displayPrice)}</p>
                        </div>
                        {selected && <Icon icon="mdi:check-circle" className="text-primary-600 w-4 h-4 flex-shrink-0" />}
                      </label>
                    );
                  })}
                </div>
                <ErrMsg field="products" />
              </>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Store Tagline <span className="text-slate-400">(optional)</span></label>
                  <input
                    type="text"
                    value={storeTagline}
                    onChange={(e) => setStoreTagline(e.target.value)}
                    placeholder="e.g. Best deals every day!"
                    maxLength={150}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Store Banner <span className="text-red-500">*</span>
                    <span className="font-normal text-slate-400 ml-1">(1200×300 recommended, max 2MB)</span>
                  </label>
                  <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleBannerChange} />
                  {bannerPreview ? (
                    <div className="relative w-full h-36 rounded-xl overflow-hidden border-2 border-slate-200 group">
                      <Image src={bannerPreview} alt="Banner preview" fill className="object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="bg-white text-slate-900 px-4 py-1.5 rounded-lg text-sm font-bold">
                          Change Image
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className={`w-full h-36 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors ${formErrors.banner ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-slate-50 hover:border-primary-400 hover:bg-primary-50'}`}
                    >
                      <Icon icon="mdi:cloud-upload-outline" className="w-7 h-7 text-slate-400 mb-2" />
                      <p className="text-sm font-medium text-slate-600">Click to upload banner</p>
                      <p className="text-xs text-slate-400 mt-0.5">PNG, JPG up to 2MB</p>
                    </div>
                  )}
                  <ErrMsg field="banner" />
                </div>
              </div>
            )}
          </section>

          {/* ── 4. Budget ── */}
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Icon icon="mdi:bank-outline" className="text-primary-600 w-5 h-5" />
              Budget
            </h2>

            {/* Pricing rates info */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-2 flex-1">
                <div className="w-7 h-7 bg-violet-100 text-violet-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon icon="mdi:cursor-default-click-outline" className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Cost per click (CPC)</p>
                  <p className="text-sm font-black text-slate-900">{formatCurrency(settings.costPerClick)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <div className="w-7 h-7 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon icon="mdi:eye-outline" className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Impressions</p>
                  <p className="text-sm font-black text-emerald-600">Free</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Daily Budget <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-sm">{getCurrencySymbol()}</span>
                  <input
                    type="number"
                    value={dailyBudget}
                    onChange={(e) => { setDailyBudget(e.target.value); setFormErrors((er) => ({ ...er, dailyBudget: '' })); }}
                    min={settings.minDailyBudget}
                    step="0.50"
                    placeholder={`Min ${fmtMoney(settings.minDailyBudget)}`}
                    className={`w-full pl-14 pr-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400 ${formErrors.dailyBudget ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'}`}
                  />
                </div>
                <ErrMsg field="dailyBudget" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Total Budget <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-sm">{getCurrencySymbol()}</span>
                  <input
                    type="number"
                    value={totalBudget}
                    onChange={(e) => { setTotalBudget(e.target.value); setFormErrors((er) => ({ ...er, totalBudget: '' })); }}
                    min={settings.minTotalBudget}
                    step="1"
                    placeholder={`Min ${fmtMoney(settings.minTotalBudget)}`}
                    className={`w-full pl-14 pr-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-primary-200 focus:border-primary-400 ${formErrors.totalBudget ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'}`}
                  />
                </div>
                <ErrMsg field="totalBudget" />
              </div>
            </div>

            {/* Live estimates */}
            {daily > 0 && total > 0 && (
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="bg-primary-50 rounded-xl p-3 border border-primary-100">
                  <p className="text-[11px] text-primary-600 font-medium">Est. daily clicks</p>
                  <p className="text-base font-black text-violet-900 mt-0.5">~{estClicksPerDay.toLocaleString()}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p className="text-[11px] text-slate-500 font-medium">Est. campaign duration</p>
                  <p className="text-base font-black text-slate-800 mt-0.5">~{estDays} day{estDays !== 1 ? 's' : ''}</p>
                </div>
              </div>
            )}

            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex gap-2 text-[11px] text-blue-700">
              <Icon icon="mdi:information-outline" className="w-4 h-4 flex-shrink-0 mt-0.5" />
              The total budget is held from your ads wallet when you submit. Unspent budget comes back to your wallet when the campaign ends.
            </div>
          </section>

          {/* ── 5. Paid from the ads wallet ── */}
          <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Icon icon="mdi:wallet-outline" className="text-primary-600 w-5 h-5" />
                Ads Wallet
              </h2>
              <Link href="/seller/ads/payment" className="text-sm font-bold text-primary-600 bg-primary-50 hover:bg-primary-100 px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors">
                <Icon icon="mdi:plus" className="w-4 h-4" /> Top up
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">Available</p>
                <p className="text-lg font-black text-slate-900">{fmtMoney(wallet.balance || 0)}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">This campaign holds</p>
                <p className="text-lg font-black text-slate-900">{fmtMoney(total)}</p>
              </div>
            </div>
            {total > 0 && total > (wallet.balance || 0) ? (
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 flex gap-2 text-[11px] text-amber-700">
                <Icon icon="mdi:alert-outline" className="w-4 h-4 flex-shrink-0 mt-0.5" />
                Your wallet is {fmtMoney(total - (wallet.balance || 0))} short. The campaign is saved as a draft and you are taken to top up; submit it from My Ads afterwards.
              </div>
            ) : (
              <div className="bg-green-50 border border-green-100 rounded-xl p-3 flex gap-2 text-[11px] text-green-700">
                <Icon icon="mdi:shield-check-outline" className="w-4 h-4 flex-shrink-0 mt-0.5" />
                No card needed: the budget is held from your wallet. Your card details are never saved.
              </div>
            )}
          </section>

          {/* ── Actions ── */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex-1 py-3 rounded-2xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-[2] py-3 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm shadow transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting
                ? <><Icon icon="svg-spinners:180-ring-with-bg" className="w-5 h-5" /> Submitting…</>
                : <><Icon icon="mdi:send-outline" className="w-5 h-5" /> Submit for Approval</>
              }
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
