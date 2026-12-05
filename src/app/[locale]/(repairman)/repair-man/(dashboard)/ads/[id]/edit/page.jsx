'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { toast } from 'react-toastify';
import { Link, useRouter } from '@/i18n/navigation';
import axiosInstance from '@/config/axiosInstance';
import handleError from '@/helper/handleError';
import RepairmanAdForm from '@/components/repairman/RepairmanAdForm';

// Edit a draft or rejected campaign
export default function EditRepairmanAdPage() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useSelector((s) => s.auth);
  const [ad, setAd] = useState(null);

  useEffect(() => {
    if (!token) return;
    axiosInstance.get(`/repairman/advertisements/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => {
        if (!['draft', 'rejected'].includes(data.data.status)) {
          toast.info('Only draft or rejected campaigns can be changed');
          router.push(`/repair-man/ads/${id}`);
          return;
        }
        setAd(data.data);
      })
      .catch((err) => { handleError(err); router.push('/repair-man/ads'); });
  }, [id, token, router]);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="max-w-3xl mx-auto">
        <Link href={`/repair-man/ads/${id}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-2"><Icon icon="mdi:arrow-left" /> Campaign</Link>
        <h1 className="text-2xl font-bold text-gray-900">Edit campaign</h1>
      </div>
      {ad ? <RepairmanAdForm campaign={ad} /> : <p className="text-center text-gray-500 py-10">Loading…</p>}
    </div>
  );
}
