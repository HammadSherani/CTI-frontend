"use client";

import React, { useState, useEffect } from "react";
import { Icon } from "@iconify/react";
import axiosInstance from "@/config/axiosInstance";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { useParams } from "next/navigation";
import { useRouter } from '@/i18n/navigation';
import VariantForm from "../../VariantForm";

export default function EditRefurbishedVariantPage() {
  const { id } = useParams();
  const { token } = useSelector((s) => s.auth);
  const router = useRouter();
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    if (!token || !id) return;
    let active = true;

    axiosInstance
      .get(`/admin/refurbish/variants/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => { if (active) setEntry(res.data.data); })
      .catch((err) => {
        if (!active) return;
        toast.error(err.response?.data?.message || "Failed to load these variants");
        router.push("/admin/refurbished/variants");
      });

    return () => { active = false; };
  }, [id, token, router]);

  // the form takes its first values from the entry, so it is shown only for the matching one
  if (!entry || entry._id !== id) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <Icon icon="mdi:loading" className="w-8 h-8 text-primary-600 animate-spin" />
      </div>
    );
  }

  return <VariantForm key={entry._id} mode="edit" initialData={entry} />;
}
