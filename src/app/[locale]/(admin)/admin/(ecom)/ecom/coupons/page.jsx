"use client";

import CouponManager from "@/components/coupons/CouponManager";

export default function MarketplaceCouponsPage() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-gray-50/50 space-y-5">
      <h1 className="text-3xl font-black text-gray-900">Marketplace Coupons</h1>
      <CouponManager role="admin" shop="ecommerce" />
    </div>
  );
}
