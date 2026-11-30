'use client'

// Admin: booking requests customers sent for catalog services (customer -> repairman).
// Status tabs with counts, search, date filter, paging, a detail view and cancelling open requests.
import React, { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import { useSelector } from 'react-redux'
import { toast } from 'react-toastify'
import axiosInstance from '@/config/axiosInstance'
import handleError from '@/helper/handleError'

const TABS = [
  { id: '', label: 'All', count: 'all' },
  { id: 'new', label: 'Waiting for repairman' },
  { id: 'accepted', label: 'Waiting for payment' },
  { id: 'booked', label: 'Booked' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'expired', label: 'Expired' },
]

const STATUS = {
  requested: { label: 'Waiting for repairman', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: 'mdi:clock-outline' },
  accepting: { label: 'Being accepted', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: 'mdi:progress-clock' },
  accepted: { label: 'Waiting for payment', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: 'mdi:credit-card-clock-outline' },
  booked: { label: 'Booked', cls: 'bg-green-50 text-green-700 border-green-200', icon: 'mdi:check-circle-outline' },
  rejected: { label: 'Rejected', cls: 'bg-red-50 text-red-700 border-red-200', icon: 'mdi:close-circle-outline' },
  cancelled: { label: 'Cancelled', cls: 'bg-gray-100 text-gray-600 border-gray-200', icon: 'mdi:cancel' },
  expired: { label: 'Repairman did not answer', cls: 'bg-gray-100 text-gray-600 border-gray-200', icon: 'mdi:timer-off-outline' },
  payment_expired: { label: 'Customer did not pay', cls: 'bg-gray-100 text-gray-600 border-gray-200', icon: 'mdi:timer-off-outline' },
}
const WINDOWS = { morning: 'Morning (9–12)', afternoon: 'Afternoon (12–4)', evening: 'Evening (4–8)' }

const money = (n, cur = 'TRY') => `${cur} ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—')
const device = (r) => [r.service?.brandId?.name, r.service?.modelId?.name].filter(Boolean).join(' ')
const shop = (r) => r.repairmanId?.repairmanProfile?.shopName || r.repairmanId?.name || '—'
const person = (u) => [u?.name, u?.lastName].filter(Boolean).join(' ') || '—'

/** "in 5h" / "3h ago" for a deadline */
function deadline(d) {
  if (!d) return ''
  const ms = new Date(d) - Date.now()
  const h = Math.round(Math.abs(ms) / 3600000)
  const span = h >= 1 ? `${h}h` : `${Math.max(1, Math.round(Math.abs(ms) / 60000))}m`
  return ms >= 0 ? `in ${span}` : `${span} ago`
}

function StatusBadge({ status }) {
  const meta = STATUS[status] || STATUS.requested
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${meta.cls}`}>
      <Icon icon={meta.icon} width={13} /> {meta.label}
    </span>
  )
}

export default function AdminServiceRequestsPage() {
  const { token } = useSelector((state) => state.auth)
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ data: [], stats: {}, pagination: { pages: 1, total: 0 } })
  const [loading, setLoading] = useState(true)
  const [openId, setOpenId] = useState(null)
  const closeDetail = useCallback(() => setOpenId(null), [])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 400)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => { setPage(1) }, [status, debouncedQ, from, to])

  const load = useCallback(async () => {
    if (!token) return
    try {
      setLoading(true)
      const params = { page, limit: 20 }
      if (status) params.status = status
      if (debouncedQ) params.q = debouncedQ
      if (from) params.from = from
      if (to) params.to = to
      const { data: res } = await axiosInstance.get('/admin/service-requests', { params, headers: { Authorization: `Bearer ${token}` } })
      setData(res)
    } catch (error) {
      handleError(error)
    } finally {
      setLoading(false)
    }
  }, [page, status, debouncedQ, from, to, token])

  useEffect(() => { load() }, [load])

  const stats = data.stats || {}
  const rows = data.data || []

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Service Requests</h1>
        <p className="text-sm text-gray-500">
          Booking requests customers sent for repairmen&apos;s catalog services. The repairman has 24 hours to answer, then the customer has 24 hours to pay.
        </p>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id || 'all'}
            onClick={() => setStatus(t.id)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition ${status === t.id ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}`}
          >
            {t.label} <span className="opacity-70">({stats[t.count || t.id] || 0})</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 bg-white border rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Icon icon="mdi:magnify" className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, repairman, shop, email or service…"
            className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
        <label className="text-xs text-gray-500">From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block mt-1 px-2 py-1.5 border border-gray-200 rounded-lg text-sm" />
        </label>
        <label className="text-xs text-gray-500">To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block mt-1 px-2 py-1.5 border border-gray-200 rounded-lg text-sm" />
        </label>
        {(q || from || to) && (
          <button onClick={() => { setQ(''); setFrom(''); setTo('') }} className="text-sm text-gray-500 hover:text-gray-800 px-2 py-2">Clear</button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-3">Requested</th>
              <th className="text-left px-4 py-3">Service</th>
              <th className="text-left px-4 py-3">Customer</th>
              <th className="text-left px-4 py-3">Repairman</th>
              <th className="text-left px-4 py-3">Wanted</th>
              <th className="text-right px-4 py-3">Total</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading…</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">No service requests found.</td></tr>
            )}
            {!loading && rows.map((r) => (
              <tr key={r._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 whitespace-nowrap text-gray-600">{fmtDateTime(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900 max-w-[220px] truncate" title={r.service?.title}>{r.service?.title || '—'}</p>
                  {device(r) && <p className="text-xs text-gray-400">{device(r)}</p>}
                </td>
                <td className="px-4 py-3">
                  <p>{person(r.customerId)}</p>
                  <p className="text-xs text-gray-400">{r.customerId?.email}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{shop(r)}</p>
                  <p className="text-xs text-gray-400">{r.repairmanId?.email}</p>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <p>{fmtDate(r.response?.scheduledDate || r.preferredDate)}</p>
                  <p className="text-xs text-gray-400">{WINDOWS[r.response?.timeWindow || r.timeWindow] || ''} · {r.delivery === 'pickup' ? 'Pickup' : 'Drop-off'}</p>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap font-medium">{money(r.total, r.service?.pricing?.currency)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                  {r.status === 'requested' && <p className="text-[11px] text-gray-500 mt-1">Answer due {deadline(r.respondBy)}</p>}
                  {r.status === 'accepted' && <p className="text-[11px] text-gray-500 mt-1">Payment due {deadline(r.payBy)}</p>}
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => setOpenId(r._id)} className="inline-flex items-center gap-1 text-primary-600 hover:underline text-sm">
                    View <Icon icon="mdi:chevron-right" width={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paging */}
      {data.pagination?.pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">{data.pagination.total} requests</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Previous</button>
            <span>Page {page} of {data.pagination.pages}</span>
            <button disabled={page >= data.pagination.pages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border rounded-lg disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {openId && <RequestDetail id={openId} token={token} onClose={closeDetail} onChanged={load} />}
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 text-right">{children || '—'}</span>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="border border-gray-100 rounded-xl p-4">
      <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">{title}</h3>
      {children}
    </div>
  )
}

/** One request: people, what was asked, the repairman's answer, quotation / payment / booking. */
function RequestDetail({ id, token, onClose, onChanged }) {
  const [r, setR] = useState(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const { data } = await axiosInstance.get(`/admin/service-requests/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      setR(data.data)
    } catch (error) {
      handleError(error)
      onClose()
    } finally {
      setLoading(false)
    }
  }, [id, token, onClose])

  useEffect(() => { load() }, [load])

  const cancel = async () => {
    if (reason.trim().length < 3) { toast.error('Please give a reason'); return }
    try {
      setBusy(true)
      const { data } = await axiosInstance.post(`/admin/service-requests/${id}/cancel`, { reason: reason.trim() }, { headers: { Authorization: `Bearer ${token}` } })
      toast.success(data.message || 'Request cancelled')
      setCancelling(false)
      setReason('')
      await load()
      onChanged()
    } catch (error) {
      handleError(error)
    } finally {
      setBusy(false)
    }
  }

  const cur = r?.service?.pricing?.currency || 'TRY'
  const canCancel = r && ['requested', 'accepted'].includes(r.status) && !['processing', 'completed', 'on_hold'].includes(r.payment?.status)

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-xl bg-white shadow-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-gray-900">Service request</h2>
            {r && <p className="text-xs text-gray-400">#{String(r._id).slice(-8).toUpperCase()} · {fmtDateTime(r.createdAt)}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100">
            <Icon icon="mdi:close" className="w-5 h-5" />
          </button>
        </div>

        {loading || !r ? (
          <div className="p-10 text-center text-gray-500">Loading…</div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge status={r.status} />
              <span className="text-lg font-bold text-gray-900">{money(r.total, cur)}</span>
            </div>
            {r.status === 'requested' && <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">The repairman must answer by {fmtDateTime(r.respondBy)} ({deadline(r.respondBy)}).</p>}
            {r.status === 'accepted' && <p className="text-sm text-blue-700 bg-blue-50 rounded-lg px-3 py-2">The customer must pay by {fmtDateTime(r.payBy)} ({deadline(r.payBy)}).</p>}
            {r.closedReason && <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">{r.closedReason}{r.closedAt ? ` · ${fmtDateTime(r.closedAt)}` : ''}</p>}

            <Section title="Service">
              <Row label="Service">{r.service?.title}</Row>
              <Row label="Device">{device(r)}</Row>
              <Row label="Repair price">{money(r.service?.pricing?.basePrice, cur)}</Row>
              <Row label="Parts">{money(r.service?.pricing?.partsPrice, cur)}</Row>
              {r.response?.pickupCharge > 0 && <Row label="Pickup charge">{money(r.response.pickupCharge, cur)}</Row>}
              <Row label="Total">{money(r.total, cur)}</Row>
            </Section>

            <div className="grid sm:grid-cols-2 gap-4">
              <Section title="Customer">
                <p className="text-sm font-medium text-gray-900">{person(r.customerId)}</p>
                <p className="text-xs text-gray-500 break-all">{r.customerId?.email}</p>
                <p className="text-xs text-gray-500">{r.customerId?.phone}</p>
              </Section>
              <Section title="Repairman">
                <p className="text-sm font-medium text-gray-900">{shop(r)}</p>
                {r.repairmanId?.repairmanProfile?.shopName && <p className="text-xs text-gray-500">{r.repairmanId?.name}</p>}
                <p className="text-xs text-gray-500 break-all">{r.repairmanId?.email}</p>
                <p className="text-xs text-gray-500">{r.repairmanId?.phone}</p>
              </Section>
            </div>

            <Section title="What the customer asked for">
              <Row label="Delivery">{r.delivery === 'pickup' ? 'Pickup from customer' : 'Customer drops it off'}</Row>
              {r.delivery === 'pickup' && <Row label="Pickup address">{r.pickupAddress}</Row>}
              <Row label="Preferred day">{fmtDate(r.preferredDate)}</Row>
              <Row label="Time">{WINDOWS[r.timeWindow]}</Row>
              {r.note && <p className="mt-2 text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2 whitespace-pre-line">“{r.note}”</p>}
            </Section>

            {r.response?.respondedAt && (
              <Section title="Repairman's answer">
                <Row label="Answered">{fmtDateTime(r.response.respondedAt)}</Row>
                {r.response.rejectionReason ? (
                  <Row label="Reason">{r.response.rejectionReason}</Row>
                ) : (
                  <>
                    <Row label="Confirmed day">{fmtDate(r.response.scheduledDate)}</Row>
                    <Row label="Time">{WINDOWS[r.response.timeWindow]}</Row>
                    {r.response.dropoffAddress && <Row label="Drop-off at">{r.response.dropoffAddress}</Row>}
                    {r.response.note && <Row label="Note">{r.response.note}</Row>}
                  </>
                )}
              </Section>
            )}

            {(r.quotation || r.payment || r.booking) && (
              <Section title="Quotation, payment and booking">
                {r.quotation && (
                  <Row label="Quotation">
                    <a href={`/quotation/${r.quotationId}`} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline inline-flex items-center gap-1">
                      {r.quotation.status} <Icon icon="mdi:open-in-new" width={13} />
                    </a>
                  </Row>
                )}
                {r.payment && <Row label="Payment">{r.payment.status} · {money(r.payment.amount?.totalAmount, r.payment.currency || cur)}</Row>}
                {r.booking && <Row label="Booking">{r.booking.status}{r.booking.bookingNumber ? ` · ${r.booking.bookingNumber}` : ''}</Row>}
              </Section>
            )}

            {canCancel && (
              <div className="border border-red-100 rounded-xl p-4">
                {!cancelling ? (
                  <button onClick={() => setCancelling(true)} className="inline-flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-700">
                    <Icon icon="mdi:cancel" width={16} /> Cancel this request
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-gray-700">The customer and the repairman are told, with this reason. Any open quotation for it can no longer be paid.</p>
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} placeholder="Reason…"
                      className="w-full border border-gray-200 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400" />
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => { setCancelling(false); setReason('') }} className="px-3 py-1.5 text-sm border rounded-lg">Back</button>
                      <button onClick={cancel} disabled={busy} className="px-3 py-1.5 text-sm rounded-lg bg-red-600 text-white disabled:opacity-50">
                        {busy ? 'Cancelling…' : 'Cancel request'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
