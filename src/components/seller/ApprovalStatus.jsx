import { Icon } from "@iconify/react";

// products added before approval existed count as approved
export const approvalOf = (product) => product?.adminApprovalStatus || "approved";

const LOOK = {
  pending: { label: "Pending", icon: "mdi:clock-outline", badge: "bg-amber-100 text-amber-700", box: "bg-amber-50 border-amber-200 text-amber-800" },
  approved: { label: "Approved", icon: "mdi:check-circle-outline", badge: "bg-green-100 text-green-700", box: "bg-green-50 border-green-200 text-green-800" },
  rejected: { label: "Rejected", icon: "mdi:close-circle-outline", badge: "bg-red-100 text-red-700", box: "bg-red-50 border-red-200 text-red-700" },
};

export function ApprovalBadge({ product }) {
  const look = LOOK[approvalOf(product)] || LOOK.pending;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${look.badge}`}>
      <Icon icon={look.icon} className="w-3.5 h-3.5" /> {look.label}
    </span>
  );
}

const TEXT = {
  pending: "Waiting for admin approval. The product is not in the store until it is approved.",
  approved: "Approved and live. Any change you save sends it for admin approval again.",
  rejected: "Rejected by the admin. Correct it and save: it is sent for approval again.",
};

/** The status with what it means, for the product's own pages. */
export function ApprovalNotice({ product, className = "" }) {
  if (!product) return null;
  const status = approvalOf(product);
  const look = LOOK[status] || LOOK.pending;
  return (
    <div className={`flex gap-3 rounded-2xl border px-4 py-3 ${look.box} ${className}`}>
      <Icon icon={look.icon} className="w-5 h-5 flex-shrink-0 mt-0.5" />
      <div className="text-sm">
        <p className="font-bold">{TEXT[status]}</p>
        {status === "rejected" && product.adminRejectionReason && (
          <p className="mt-1 break-words">Reason: {product.adminRejectionReason}</p>
        )}
      </div>
    </div>
  );
}
