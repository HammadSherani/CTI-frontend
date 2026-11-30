"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import CouponManager from "@/components/coupons/CouponManager";

const SHOPS = [
  { key: "ecommerce", label: "Marketplace", icon: "mdi:storefront-outline" },
  { key: "refurbished", label: "Refurbished", icon: "mdi:cellphone-check" },
];

export default function SellerCouponsPage() {
  const [shop, setShop] = useState("ecommerce");
  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen space-y-5">
      <div>
        <h1 className="text-2xl font-black text-gray-900">Coupons</h1>
        <p className="text-gray-500 text-sm mt-1">Make discount codes for your products</p>
      </div>
      <div className="inline-flex gap-1 p-1 bg-white border border-gray-200 rounded-2xl">
        {SHOPS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setShop(s.key)}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 ${shop === s.key ? "bg-primary-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
          >
            <Icon icon={s.icon} className="w-4 h-4" /> {s.label}
          </button>
        ))}
      </div>
      <CouponManager key={shop} role="seller" shop={shop} />
    </div>
  );
}
