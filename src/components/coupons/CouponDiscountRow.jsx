import { Icon } from "@iconify/react";
import { formatCurrency } from "@/helper/currencyFormatter";
import { couponDiscount } from "@/helper/coupon";

/** The coupon line of an order's price summary; nothing when no coupon touched these items. */
export default function CouponDiscountRow({ order }) {
  const discount = couponDiscount(order);
  if (!discount) return null;
  return (
    <div className="flex justify-between gap-3 text-sm text-emerald-600">
      <span className="flex items-center gap-1.5">
        <Icon icon="mdi:ticket-percent-outline" className="w-4 h-4" />
        Coupon {order.coupon?.code}
        {order.coupon?.percent ? ` (${order.coupon.percent}%)` : ""}
        {order.coupon?.ownerRole === "admin" ? " · by platform" : ""}
      </span>
      <span className="font-semibold">-{formatCurrency(discount)}</span>
    </div>
  );
}
