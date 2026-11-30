"use client";

import { formatCurrency } from "@/helper/currencyFormatter";
import React, { useState, useEffect, useCallback } from "react";
import { Icon } from "@iconify/react";
import axiosInstance from "@/config/axiosInstance";
import { DataTable } from "@/components/partials/admin/ecom/DataTable";
import SummaryCards from "@/components/partials/admin/ecom/SummaryCards";
import SearchInput from "@/components/partials/admin/ecom/SearchInput";
import { CustomDropdown } from "@/components/partials/admin/ecom/Dropdown";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import moment from "moment";
import { useRouter } from "@/i18n/navigation";
import { confirmSellerCancel } from "@/components/shipment/ShippingPaid";
import DeliveryInvoiceModal from "@/components/partials/seller/DeliveryInvoiceModal";
import { errorText } from "@/helper/errorText";

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Processing", value: "processing" },
  { label: "Shipping", value: "shipping" },
  { label: "Shipped", value: "shipped" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

const ALL_STATUSES = [
  { label: "Pending", value: "pending" },
  { label: "Processing", value: "processing" },
  { label: "Shipping", value: "shipping" },
  { label: "Shipped", value: "shipped" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

const ORDER_STATUS_STYLES = {
  pending:    "bg-blue-50 text-blue-700 border-blue-200",
  processing: "bg-indigo-50 text-indigo-700 border-indigo-200",
  shipping:   "bg-cyan-50 text-cyan-700 border-cyan-200",
  shipped:    "bg-violet-50 text-violet-700 border-violet-200",
  delivered:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled:  "bg-red-50 text-red-700 border-red-200",
};

const ALLOWED_TRANSITIONS = {
  pending:    ["processing", "shipping", "shipped", "cancelled"],
  processing: ["shipping", "shipped", "cancelled"],
  shipping:   ["shipped", "cancelled"],
  shipped:    ["delivered"],
  delivered:  [],
  cancelled:  [],
};

/* ─── Inline Status Dropdown ─────────────────────────────────── */
function InlineStatusDropdown({ row, onUpdate, updatingId }) {
  const transitions = (ALLOWED_TRANSITIONS[row.orderStatus] || [])
    .filter((next) => row.shipmentStatus === "created" ? next !== "cancelled" : !["shipping", "shipped", "delivered"].includes(next));
  const isUpdating = updatingId === row._id;
  const cls = ORDER_STATUS_STYLES[row.orderStatus] || "bg-gray-50 text-gray-600 border-gray-200";

  if (transitions.length === 0) {
    return (
      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${cls}`}>
        {row.orderStatus}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${cls}`}>
        {row.orderStatus}
      </span>
      <div className="relative flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-1.5 py-0.5 shadow-sm">
        {isUpdating ? (
          <Icon icon="mdi:loading" className="animate-spin w-3 h-3 text-gray-400" />
        ) : (
          <Icon icon="mdi:swap-horizontal" className="w-3 h-3 text-gray-400" />
        )}
        <select
          disabled={isUpdating}
          value=""
          onChange={(e) => { if (e.target.value) onUpdate(row._id, e.target.value); }}
          className="text-[10px] font-semibold text-gray-600 focus:outline-none bg-transparent cursor-pointer disabled:opacity-50 pr-0.5"
        >
          <option value="">Change…</option>
          {transitions.map((t) => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────── */
export default function RefurbishedOrdersPage() {
  const router = useRouter();
  const { token } = useSelector((state) => state.auth);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, totalItems: 0 });
  const [summary, setSummary] = useState({ total: 0, pending: 0, processing: 0, shipped: 0, delivered: 0, cancelled: 0 });
  const [updatingId, setUpdatingId] = useState(null);
  const [deliveryModal, setDeliveryModal] = useState(null); // delivered order that still needs its invoice

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const { data } = await axiosInstance.get("/seller/refurbished-orders", {
        params: { page, limit: 12, search: search.trim() || undefined, status: status || undefined },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        setOrders(data.data || []);
        setPagination(data.pagination || { totalPages: 1, totalItems: 0 });
        if (data.summary) setSummary(data.summary);
      }
    } catch (err) {
      toast.error(errorText(err, "Failed to load refurbished orders"));
    } finally {
      setLoading(false);
    }
  }, [token, page, search, status]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const handleStatusUpdate = async (orderId, newStatus) => {
    if (newStatus === "cancelled" && !confirmSellerCancel()) return;
    setUpdatingId(orderId);
    try {
      const { data } = await axiosInstance.put(
        `/seller/refurbished-orders/${orderId}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || `Status updated to '${newStatus}'`);
        setOrders((prev) =>
          prev.map((o) => o._id === orderId ? { ...o, orderStatus: data.data?.orderStatus || newStatus } : o)
        );
        const row = orders.find((o) => o._id === orderId);
        if (newStatus === "delivered" && row && !row.invoiceStatus) setDeliveryModal(row);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const columns = [
    {
      header: "Order No",
      accessor: (row) => (
        <span className="font-mono font-bold text-gray-800 text-xs">
          {row.orderNo || row.orderId || row._id}
        </span>
      ),
    },
    {
      header: "Customer",
      accessor: (row) => (
        <div>
          <p className="font-bold text-gray-800 text-xs">
            {row.customerName}
          </p>
        </div>
      ),
    },
    {
      header: "Date",
      accessor: (row) => (
        <p className="text-gray-500 text-xs">{moment(row.createdAt).format("DD MMM YYYY")}</p>
      ),
    },
    {
      header: "Items",
      accessor: (row) => (
        <span className="font-semibold text-gray-700 text-xs">{row.items?.length || 0} item(s)</span>
      ),
    },
    {
      header: "Status",
      accessor: (row) => (
        <InlineStatusDropdown row={row} onUpdate={handleStatusUpdate} updatingId={updatingId} />
      ),
    },
    {
      header: "Total",
      accessor: (row) => (
        <span className="font-black text-gray-800 text-xs">{formatCurrency(row.totalAmount)}</span>
      ),
    },
    {
      header: "Actions",
      accessor: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push(`/seller/refurbished/orders/${row._id}`)}
            className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 font-bold transition-colors"
          >
            <Icon icon="solar:eye-bold" className="w-4 h-4" />
            View Details
          </button>
          {/* only delivered orders whose invoice is missing or was rejected */}
          {row.orderStatus === "delivered" && [null, undefined, "pending_submission", "rejected"].includes(row.invoiceStatus) && (
            <button
              onClick={() => router.push(`/seller/refurbished/orders/${row._id}#invoice`)}
              className={`p-1.5 rounded-lg transition-colors ${row.invoiceStatus === "rejected" ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"}`}
              title={row.invoiceStatus === "rejected" ? "Invoice rejected — upload again" : "Upload Invoice"}
            >
              <Icon icon="solar:bill-list-bold-duotone" className="w-5 h-5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const cards = [
    { label: "Total Orders", value: summary.total || 0, icon: "solar:box-minimalistic-linear", color: "#3b82f6" },
    { label: "Pending", value: summary.pending || 0, icon: "solar:clock-circle-linear", color: "#f97316" },
    { label: "Processing", value: summary.processing || 0, icon: "solar:settings-linear", color: "#6366f1" },
    { label: "Shipped", value: summary.shipped || 0, icon: "solar:delivery-linear", color: "#8b5cf6" },
    { label: "Delivered", value: summary.delivered || 0, icon: "solar:check-circle-linear", color: "#10b981" },
    { label: "Cancelled", value: summary.cancelled || 0, icon: "solar:close-circle-linear", color: "#ef4444" },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {deliveryModal && (
        <DeliveryInvoiceModal
          order={deliveryModal}
          onClose={() => setDeliveryModal(null)}
          onUploadNow={() => { setDeliveryModal(null); fetchOrders(); }}
        />
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-800">Refurbished Device Orders</h1>
          <p className="text-xs text-gray-400 mt-1">Manage the orders for your refurbished products</p>
        </div>
      </div>

      <SummaryCards data={cards} />

      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="w-full md:flex-1">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by order number, customer or product..." />
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <div className="w-44">
            <CustomDropdown
              icon="mdi:filter-variant"
              placeholder="Filter Status"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(val) => { setStatus(val); setPage(1); }}
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <Icon icon="mdi:loading" className="animate-spin text-3xl text-primary-500 mb-2" />
            <p className="text-xs text-gray-400">Loading orders...</p>
          </div>
        ) : (
          <DataTable
            data={orders}
            columns={columns}
            pagination={{
              currentPage: page,
              totalPages: pagination.totalPages || 1,
              totalItems: pagination.totalItems || 0,
              itemsPerPage: 12,
              hasPrevPage: page > 1,
              hasNextPage: page < (pagination.totalPages || 1),
            }}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
