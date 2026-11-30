"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Icon } from "@iconify/react";
import axiosInstance from "@/config/axiosInstance";
import { DataTable } from "@/components/partials/admin/ecom/DataTable";
import SummaryCards from "@/components/partials/admin/ecom/SummaryCards";
import SearchInput from "@/components/partials/admin/ecom/SearchInput";
import { CustomDropdown } from "@/components/partials/admin/ecom/Dropdown";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import { useRouter } from '@/i18n/navigation';
import moment from "moment";
import { SELL_STATUSES, SELL_STATUS_STYLES } from "@/constant/sellRequestStatus";

const PAGE_SIZE = 10;

export default function SellRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ totalPages: 1, totalItems: 0 });
  const [stats, setStats] = useState({ total: 0, pending: 0, completed: 0 });
  const [typed, setTyped] = useState("");
  const latest = useRef(0);
  const { token } = useSelector((s) => s.auth);
  const router = useRouter();

  // search once the admin stops typing
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const fetchRequests = useCallback(async () => {
    const mine = ++latest.current; // an older, slower answer must not replace a newer one
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (statusFilter !== "") params.set("status", statusFilter);
      if (search !== "") params.set("search", search);

      const { data } = await axiosInstance.get(`/admin/refurbish/sell-requests?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (mine !== latest.current) return;
      setRequests(data.data || []);
      setPageInfo({ totalPages: data.totalPages || 1, totalItems: data.totalRequests || 0 });
      if (data.stats) setStats(data.stats);
    } catch (err) {
      if (mine === latest.current) toast.error(err.response?.data?.message || "Failed to load sell requests");
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, [token, statusFilter, search, page]);

  useEffect(() => {
    if (token) fetchRequests();
  }, [token, fetchRequests]);

  const summaryCards = [
    { label: "Total Requests", value: stats.total, icon: "mdi:file-document-multiple-outline", color: "#6366f1" },
    { label: "Pending", value: stats.pending, icon: "mdi:clock-outline", color: "#f59e0b" },
    { label: "Completed", value: stats.completed, icon: "mdi:check-circle-outline", color: "#10b981" },
  ];

  const statusOptions = [
    { label: "All Statuses", value: "" },
    ...SELL_STATUSES.map((status) => ({ label: status, value: status })),
  ];

  const columns = [
    {
      key: "trackingId",
      header: "Tracking ID",
      cell: (row) => (
        <span className="font-bold text-gray-800 text-sm">{row.trackingId}</span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (row) => (
        <div>
          <p className="font-bold text-gray-800 text-sm">{row.customerInfo?.name || "—"}</p>
          <p className="text-xs text-gray-400">{row.customerInfo?.phone || row.customerInfo?.email}</p>
        </div>
      ),
    },
    {
      key: "device",
      header: "Device",
      cell: (row) => (
        <div>
          <p className="font-bold text-gray-800 text-sm">{row.modelId?.name || "—"}</p>
          <p className="text-xs text-gray-400">{row.brandId?.name}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      cell: (row) => (
        <span className="text-sm text-gray-600">
          {moment(row.createdAt).format("DD MMM YYYY, hh:mm A")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => {
        return (
          <span className={`inline-flex px-3 py-1 text-xs font-bold rounded-full capitalize ${SELL_STATUS_STYLES[row.status] || SELL_STATUS_STYLES.Pending}`}>
            {row.status}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      cell: (row) => (
        <button
          onClick={() => router.push(`/admin/refurbished/requests/${row._id}`)}
          className="p-2 hover:bg-primary-50 rounded-xl text-primary-600"
          title="View Details"
        >
          <Icon icon="mdi:eye-outline" className="w-5 h-5" />
        </button>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-gray-50/50 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900">Sell Requests</h1>
          <p className="text-gray-500 text-sm mt-1">Manage user requests to sell their old phones</p>
        </div>
      </div>

      <SummaryCards data={summaryCards} />

      <div className="bg-white rounded-3xl border border-gray-200/60 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex-1 w-full">
            <SearchInput value={typed} onChange={(v) => setTyped(v)} placeholder="Search by tracking ID, name, email or phone..." />
          </div>
          <div className="w-full sm:w-48">
            <CustomDropdown icon="mdi:filter-outline" placeholder="Status" options={statusOptions} value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(1); }} />
          </div>
        </div>

        <DataTable
          data={requests}
          columns={columns}
          loading={loading}
          pagination={{
            currentPage: page,
            totalPages: pageInfo.totalPages,
            totalItems: pageInfo.totalItems,
            itemsPerPage: PAGE_SIZE,
            hasPrevPage: page > 1,
            hasNextPage: page < pageInfo.totalPages,
          }}
          onPageChange={setPage}
          emptyIcon="mdi:cellphone-arrow-down"
          emptyTitle="No sell requests found"
          emptyDescription="There are no requests matching your criteria"
        />
      </div>
    </div>
  );
}
