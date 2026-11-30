"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useParams } from 'next/navigation';
import { Icon } from '@iconify/react';
import Breadcrumb from '@/components/ui/Breadcrumb';
import axiosInstance from '@/config/axiosInstance';
import { toast } from 'react-toastify';
import { syncSellInfo, readSellInfo, writeSellInfo } from '@/helper/sellDevice';

const STEP_ITEMS = [
  { id: 1, name: 'Brand' },
  { id: 2, name: 'Model' },
  { id: 3, name: 'Variants' },
  { id: 4, name: 'Condition' },
  { id: 5, name: 'Upload Media' },
  { id: 6, name: 'Quote' },
  { id: 7, name: 'Booking' },
];

export default function SellVariantsPage() {
  const router = useRouter();
  const { categorySlug, brandSlug, modelSlug } = useParams();
  
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariants, setSelectedVariants] = useState({});

  const modelName = modelSlug?.replace(/-/g, ' ');

  useEffect(() => {
    if (!brandSlug || !modelSlug) return;

    axiosInstance.get(`/public/sell-device/config/${brandSlug}/${modelSlug}`)
      .then(res => {
        const fetchedConfig = res.data.data;
        const info = syncSellInfo(fetchedConfig, { categorySlug, brandSlug, modelSlug });
        setConfig(fetchedConfig);
        setSelectedVariants(Object.fromEntries(info.selectedVariants.map(v => [v.key, v.value])));
      })
      .catch(err => {
        console.error(err);
        toast.error(err.response?.data?.message || "Failed to load device configuration.");
        router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}`);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [brandSlug, modelSlug, categorySlug, router]);

  const handleVariantSelect = (key, value) => {
    const updatedVariants = { ...selectedVariants, [key]: value };
    setSelectedVariants(updatedVariants);

    const saved = readSellInfo(brandSlug, modelSlug);
    if (saved) {
      const chosen = config.variants.filter(v => updatedVariants[v.key]).map(v => ({ key: v.key, value: updatedVariants[v.key] }));
      writeSellInfo({ ...saved, selectedVariants: chosen });
    }
  };

  const toCondition = () => router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}/${modelSlug}/condition`);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Icon icon="mdi:loading" className="w-8 h-8 text-primary-600 animate-spin" />
      </div>
    );
  }

  if (!config) return null;

  const hasVariants = config.variants && config.variants.length > 0;
  const missing = config.variants.filter(v => !selectedVariants[v.key]).map(v => v.key);

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="px-6 md:px-12 py-3 bg-white border-b border-gray-100">
        <Breadcrumb />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Step Indicator (7 Steps) */}
        <div className="max-w-4xl mx-auto mb-12">
          <div className="flex items-center justify-between text-xs font-bold text-gray-400 uppercase tracking-wider overflow-x-auto py-2">
            {STEP_ITEMS.map((step, idx) => (
              <React.Fragment key={step.id}>
                <button
                  onClick={() => {
                    if (step.id === 1) router.push(`/sell-devices/${categorySlug}/brands`);
                    if (step.id === 2) router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}`);
                  }}
                  disabled={step.id >= 3}
                  className={`flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    step.id === 3 ? 'text-primary-600' : step.id < 3 ? 'text-primary-500 hover:text-primary-600' : 'text-gray-400'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                    step.id === 3 ? 'bg-primary-600 text-white' : step.id < 3 ? 'bg-primary-100 text-primary-600' : 'bg-gray-200 text-gray-500'
                  }`}>
                    {step.id < 3 ? '✓' : step.id}
                  </span>
                  {step.name}
                </button>
                {idx < STEP_ITEMS.length - 1 && (
                  <div className={`h-[2px] flex-1 min-w-[20px] mx-2 transition-colors ${
                    step.id < 3 ? 'bg-primary-600' : 'bg-gray-200'
                  }`}></div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Back Button */}
        <div className="mb-6">
          <button
            onClick={() => router.push(`/sell-devices/${categorySlug}/brands/${brandSlug}`)}
            className="flex items-center gap-2 text-primary-600 hover:text-primary-700 font-bold transition text-sm cursor-pointer"
          >
            <Icon icon="lucide:chevron-left" />
            <span>Back to Model Selection</span>
          </button>
        </div>

        {/* Dynamic Variant View */}
        {!hasVariants ? (
          <div className="space-y-6 text-center max-w-lg mx-auto py-12 bg-white rounded-3xl border border-gray-100 shadow-xs p-8">
            <div className="w-16 h-16 bg-primary-50 text-primary-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Icon icon="lucide:check-circle" className="text-3xl" />
            </div>
            <h2 className="text-2xl font-black text-gray-900">No Variant Selection Required</h2>
            <p className="text-gray-500">This model does not require any variant selection. You can proceed to the next step.</p>
            <button
              onClick={toCondition}
              className="mt-6 w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2"
            >
              <span>Continue to Condition</span>
              <Icon icon="lucide:arrow-right" />
            </button>
          </div>
        ) : (
          <div className="space-y-8 max-w-3xl">
            <div>
              <h2 className="text-3xl font-black text-gray-900">Choose Your Device Options</h2>
              <p className="text-gray-500 text-sm mt-1">
                Select every option for your <span className="font-bold text-primary-600 capitalize">{config.model.name || modelName}</span>
              </p>
            </div>

            {/* every option group is on this screen, so none of them is out of sight */}
            {config.variants.map((variant) => (
              <section key={variant.key} className="space-y-3">
                <h3 className="text-lg font-black text-gray-900 capitalize">{variant.key}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {variant.values.map((val) => {
                    const isSelected = selectedVariants[variant.key] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleVariantSelect(variant.key, val)}
                        className={`group bg-white border rounded-2xl p-3 text-left transition-all duration-200 shadow-xs cursor-pointer flex items-center gap-2.5 ${
                          isSelected
                            ? 'border-primary-500 ring-2 ring-primary-50 bg-primary-50/10'
                            : 'border-gray-200/80 hover:border-primary-500 hover:shadow-xs'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          isSelected ? 'bg-primary-600 text-white' : 'bg-gray-50 text-gray-400 group-hover:bg-primary-50 group-hover:text-primary-600'
                        }`}>
                          <Icon icon="lucide:check-circle" className="text-base" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-gray-800 text-sm truncate">{val}</h4>
                        </div>
                        {isSelected && (
                          <Icon icon="lucide:check" className="text-primary-600 text-sm font-bold ml-auto flex-shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                {missing.length ? `Still to select: ${missing.join(', ')}` : 'All options selected.'}
              </p>
              <button
                type="button"
                onClick={toCondition}
                disabled={missing.length > 0}
                className="px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2 disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none disabled:cursor-not-allowed"
              >
                <span>Continue to Condition</span>
                <Icon icon="lucide:arrow-right" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
