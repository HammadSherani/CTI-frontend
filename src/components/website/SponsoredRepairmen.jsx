'use client';

// "Sponsored" repairmen / services (repairman ad campaigns). placement: repairmen | services | home.
// Being shown is free for the repairman; a click is counted (and paid) before opening the page.
import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { useRouter } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import { formatCurrency } from '@/helper/currencyFormatter';

export default function SponsoredRepairmen({ placement = 'repairmen', limit = 3, title = 'Sponsored', className = '' }) {
  const router = useRouter();
  const [ads, setAds] = useState([]);

  useEffect(() => {
    let alive = true;
    axiosInstance.get('/ads/repairmen', { params: { placement, limit } })
      .then(({ data }) => { if (alive) setAds(data?.data || []); })
      .catch(() => { if (alive) setAds([]); });
    return () => { alive = false; };
  }, [placement, limit]);

  if (!ads.length) return null;

  const open = (ad, href) => {
    // count the click without making the visitor wait for it
    axiosInstance.post(`/ads/repairmen/${ad.adId}/click`).catch(() => { });
    router.push(href);
  };

  return (
    <section className={className}>
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <span className="text-[10px] uppercase tracking-wide font-semibold text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">Ad</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ads.map((ad) => {
          const r = ad.repairman;
          const profileHref = `/repairmans/${r._id}`;
          return (
            <div key={ad.adId} className="relative bg-white rounded-xl border border-amber-200 shadow-sm p-4 flex flex-col gap-3">
              <span className="absolute top-3 right-3 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">Sponsored</span>
              <button type="button" onClick={() => open(ad, profileHref)} className="flex items-center gap-3 text-left">
                {r.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.photo} alt={r.name} className="w-12 h-12 rounded-full object-cover border" />
                ) : (
                  <span className="w-12 h-12 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center"><Icon icon="mdi:tools" className="w-6 h-6" /></span>
                )}
                <span className="min-w-0 pr-16">
                  <span className="block font-semibold text-gray-900 truncate">{r.name}</span>
                  <span className="flex items-center gap-1 text-xs text-gray-500">
                    <Icon icon="mdi:star" className="text-amber-400" /> {Number(r.rating || 0).toFixed(1)}
                    {r.totalReviews > 0 && <span>({r.totalReviews})</span>}
                    {r.totalJobs > 0 && <span>· {r.totalJobs} jobs</span>}
                  </span>
                </span>
              </button>
              {ad.tagline && <p className="text-sm text-gray-600">{ad.tagline}</p>}
              {ad.type === 'service' && ad.services?.length > 0 && (
                <div className="space-y-1.5">
                  {ad.services.map((s) => (
                    <button key={s._id} type="button" onClick={() => open(ad, `/service-catalog/${s._id}`)}
                      className="w-full flex items-center justify-between gap-2 text-left text-sm rounded-lg bg-gray-50 hover:bg-gray-100 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block font-medium text-gray-800 truncate">{s.title}</span>
                        {s.device && <span className="block text-xs text-gray-400">{s.device}</span>}
                      </span>
                      <span className="font-semibold text-primary-600 whitespace-nowrap">{formatCurrency(s.total || 0, s.currency)}</span>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => open(ad, ad.type === 'service' && ad.services?.[0] ? `/service-catalog/${ad.services[0]._id}` : profileHref)}
                className="mt-auto text-sm font-semibold text-primary-600 hover:underline text-left">
                {ad.type === 'service' ? 'Book a service' : 'View profile'} →
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
