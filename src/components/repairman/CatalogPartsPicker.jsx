'use client';

// Parts of a catalog service, chosen from the admin's parts catalog. The admin supplies them:
// their price is the catalog price (after discount), and every booking of the service creates
// a parts order for the repairman.
import { useState } from 'react';
import { Icon } from '@iconify/react';
import PartModal, { discountedPrice } from '@/app/[locale]/(repairman)/repair-man/(dashboard)/job-board/[id]/PartModal';
import { formatCurrency } from '@/helper/currencyFormatter';

export const partsTotal = (parts = []) =>
  Math.round(parts.reduce((sum, p) => sum + discountedPrice(p), 0) * 100) / 100;

export default function CatalogPartsPicker({ parts = [], onChange, legacyPartsPrice = 0 }) {
  const [open, setOpen] = useState(false);
  const remove = (id) => onChange(parts.filter((p) => String(p._id) !== String(id)));

  return (
    <div className="md:col-span-2">
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-gray-700">Parts (from the parts catalog)</label>
        <button type="button" onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg">
          <Icon icon="heroicons:plus" className="w-4 h-4" /> {parts.length ? 'Change parts' : 'Choose parts'}
        </button>
      </div>

      {parts.length ? (
        <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
          {parts.map((p) => (
            <div key={p._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-gray-900 truncate">{p.name}</p>
                {p.sku && <p className="text-xs text-gray-400">{p.sku}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-gray-800 whitespace-nowrap">{formatCurrency(discountedPrice(p))}</span>
                <button type="button" onClick={() => remove(p._id)} aria-label={`Remove ${p.name}`} className="text-gray-400 hover:text-red-600">
                  <Icon icon="heroicons:x-mark" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between px-4 py-2.5 text-sm bg-gray-50">
            <span className="text-gray-600">Parts price</span>
            <span className="font-bold text-gray-900">{formatCurrency(partsTotal(parts))}</span>
          </div>
        </div>
      ) : (
        <div className="border border-dashed border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-500">
          No parts. Choose them if this repair needs a part; the admin supplies it and its price is added.
        </div>
      )}

      {legacyPartsPrice > 0 && !parts.length && (
        <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          This service had a typed parts price of {formatCurrency(legacyPartsPrice)}. Parts now come from the parts catalog:
          choose them above. Saving without parts sets the parts price to 0.
        </p>
      )}
      <p className="mt-2 text-xs text-gray-500">
        Parts are supplied by the admin. When a customer books and pays, a parts order is created for you automatically.
      </p>

      <PartModal
        isOpen={open}
        onClose={() => setOpen(false)}
        setPartsArray={(list) => onChange(Array.isArray(list) ? list : [])}
        initialSelectedParts={parts}
      />
    </div>
  );
}
