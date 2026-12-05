'use client';

import RepairmanAdForm from '@/components/repairman/RepairmanAdForm';
import { Link } from '@/i18n/navigation';
import { Icon } from '@iconify/react';

export default function CreateRepairmanAdPage() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="max-w-3xl mx-auto">
        <Link href="/repair-man/ads" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-2">
          <Icon icon="mdi:arrow-left" /> Ads
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">New ad campaign</h1>
        <p className="text-sm text-gray-500">Shown as &quot;Sponsored&quot; on the repairmen list, the service catalog and the home page after the admin approves it.</p>
      </div>
      <RepairmanAdForm />
    </div>
  );
}
