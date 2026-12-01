'use client';

import { useState, useEffect, useCallback } from 'react';
import { isRealTrackingUrl } from '@/helper/trackingUrl';
import { useParams, useSearchParams } from 'next/navigation';
import { Link ,useRouter} from '@/i18n/navigation';
import { Icon } from '@iconify/react';
import { useSelector } from 'react-redux';
import axiosInstance from '@/config/axiosInstance';
import { toast } from 'react-toastify';
import moment from 'moment';
import InvoiceGenerator from '@/components/website/InvoiceGenerator';
import { formatCurrency } from '@/helper/currencyFormatter';
import ReturnItemPicker, { canRequestReturn, initialReturnUnits, selectedReturnItems, remainingUnits, returnPeriodOver } from '@/components/website/ReturnItemPicker';
import useReturnWindow from '@/hooks/useReturnWindow';
import { OrderItemReviewButton, REVIEW_BASE } from '@/components/website/ProductReview';
import CouponDiscountRow from "@/components/coupons/CouponDiscountRow";
import { itemsBeforeCoupon, couponDiscount } from "@/helper/coupon";
import { returnAmounts } from "@/helper/returnAmount";

/* ══════════════════════════════════════════
   STATUS HELPERS
   ══════════════════════════════════════════ */
const ORDER_STATUS = {
  pending:    { color: 'bg-blue-100 text-blue-700',     icon: 'solar:clock-circle-bold-duotone',      label: 'Pending' },
  processing: { color: 'bg-indigo-100 text-indigo-700', icon: 'solar:settings-bold-duotone',          label: 'Processing' },
  shipping:   { color: 'bg-amber-100 text-amber-700',   icon: 'solar:delivery-bold-duotone',          label: 'Shipping' },
  shipped:    { color: 'bg-violet-100 text-violet-700', icon: 'solar:box-bold-duotone',               label: 'Shipped' },
  delivered:  { color: 'bg-emerald-100 text-emerald-700', icon: 'solar:check-circle-bold-duotone',   label: 'Delivered' },
  on_hold:    { color: 'bg-orange-100 text-orange-700', icon: 'solar:pause-circle-bold-duotone',      label: 'On Hold' },
  cancelled:  { color: 'bg-red-100 text-red-700',       icon: 'solar:close-circle-bold-duotone',     label: 'Cancelled' },
};

const PAYMENT_STATUS = {
  PAID:    { color: 'bg-emerald-100 text-emerald-700', label: 'Paid' },
  PENDING: { color: 'bg-amber-100 text-amber-700',    label: 'Pending' },
  FAILED:  { color: 'bg-red-100 text-red-700',        label: 'Failed' },
};

const TIMELINE_STEPS = ['pending', 'processing', 'shipping', 'shipped', 'delivered'];

const RETURN_STATUS_CFG = {
  requested: { label: 'Return Pending Review', bg: 'bg-blue-50 text-blue-700 border-blue-200',    icon: 'solar:refresh-circle-bold-duotone' },
  shipped:   { label: 'Return Shipped Back',   bg: 'bg-amber-50 text-amber-700 border-amber-200', icon: 'solar:delivery-bold-duotone' },
  approved:  { label: 'Return Approved',       bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: 'solar:check-circle-bold-duotone' },
  rejected:  { label: 'Return Rejected',       bg: 'bg-red-50 text-red-700 border-red-200',       icon: 'solar:close-circle-bold-duotone' },
};

function OrderStatusBadge({ status }) {
  const cfg = ORDER_STATUS[status?.toLowerCase()] || { color: 'bg-gray-100 text-gray-600', label: status, icon: 'solar:help-bold' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${cfg.color}`}>
      <Icon icon={cfg.icon} className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}

// ── PaymentBadge ──
function PaymentBadge({ status }) {
  const cfg = PAYMENT_STATUS[status] || { color: 'bg-gray-100 text-gray-600', label: status };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}

/* ══════════════════════════════════════════
   ASK SELLER MODAL  (Order Enquiry)
   ══════════════════════════════════════════ */
const ORDER_QUICK_SUBJECTS = [
  'Where is my order?',
  'Tracking information',
  'Delivery issue',
  'Invoice request',
  'Product issue',
  'Wrong item received',
];

function OrderEnquiryModal({ order, onClose, onSubmit, loading }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  // This order can hold items from more than one seller (or an admin-owned
  // item) — build one contact option per distinct seller so the message
  // reaches the right party instead of always going to whoever owns the
  // first item.
  const sellerOptions = [];
  const seenSellerIds = new Set();
  (order?.items || []).forEach((item) => {
    const sid = item.sellerId?._id || item.sellerId;
    if (!sid || seenSellerIds.has(sid)) return;
    seenSellerIds.add(sid);
    const productLabel = item.productId?.title || item.productId?.name || 'Item';
    // Only a real seller name counts here — falling back to the product name
    // for both would just repeat it ("iPhone 11 — iPhone 11").
    const sellerLabel = item.sellerId?.name || item.sellerId?.storeName || null;
    sellerOptions.push({
      sellerId: sid,
      productLabel,
      sellerLabel: sellerLabel && sellerLabel !== productLabel ? sellerLabel : null,
    });
  });
  const [selectedSellerId, setSelectedSellerId] = useState(sellerOptions[0]?.sellerId || null);

  const handleSubmit = () => {
    if (!subject.trim()) { toast.error('Subject is required'); return; }
    if (!message.trim()) { toast.error('Message is required'); return; }
    onSubmit({ subject: subject.trim(), message: message.trim(), sellerId: selectedSellerId });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg">
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
          <div>
            <h3 className="font-extrabold text-gray-900 text-base">Contact Seller</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Order: <span className="font-mono font-bold text-gray-600">{order?.orderId || order?.orderNo}</span>
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 transition-colors">
            <Icon icon="solar:close-circle-bold" className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Seller Picker — only shown when this order has more than one seller */}
          {sellerOptions.length > 1 && (
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1.5">
                Which item is this about? <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedSellerId || ''}
                onChange={(e) => setSelectedSellerId(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-400 transition-all"
              >
                {sellerOptions.map((s) => (
                  <option key={s.sellerId} value={s.sellerId}>
                    {s.sellerLabel ? `${s.productLabel} — ${s.sellerLabel}` : s.productLabel}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-400 mt-1">This order has items from more than one seller — pick which one your message is for.</p>
            </div>
          )}

          {/* Quick Templates */}
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-2">Quick Select</p>
            <div className="flex flex-wrap gap-1.5">
              {ORDER_QUICK_SUBJECTS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSubject(s)}
                  className={`text-xs px-3 py-1.5 rounded-xl border font-semibold transition-all ${
                    subject === s
                      ? 'bg-primary-500 text-white border-primary-500 shadow-sm'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-primary-300 hover:bg-primary-50'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1.5">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="What would you like to ask the seller?"
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-400 transition-all"
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1.5">
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your issue or question in detail..."
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none resize-none focus:ring-2 focus:ring-primary-500 focus:border-primary-400 transition-all"
            />
            <p className="text-[11px] text-gray-400 mt-1 text-right">{message.length} chars</p>
          </div>
        </div>

        <div className="px-6 pb-5 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !subject.trim() || !message.trim()}
            className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            {loading
              ? <Icon icon="svg-spinners:180-ring-with-bg" className="w-4 h-4 mx-auto" />
              : 'Send Message'
            }
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   RETURN MODAL
   ══════════════════════════════════════════ */
function ReturnRequestModal({ order, onClose, onSubmit, loading }) {
  const isRefurbished = order?.orderNo?.startsWith('REF-') || order?.orderId?.startsWith('REF-');
  const [reason, setReason] = useState('');
  const [images, setImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  // marketplace orders: { [position of the item in the order]: units to return }
  const [units, setUnits] = useState(() => initialReturnUnits(order));
  const [selectedItems, setSelectedItems] = useState({});

  useEffect(() => {
    const previews = images.map(image => ({ file: image, url: URL.createObjectURL(image) }));
    setImagePreviews(previews);
    return () => previews.forEach(preview => URL.revokeObjectURL(preview.url));
  }, [images]);

  useEffect(() => {
    if (order && isRefurbished) {
      const initial = {};
      order.items.forEach(item => {
        const key = `${item.productId?._id || item.productId}-${item.variantId?._id || item.variantId}`;
        initial[key] = {
          selected: false,
          quantity: remainingUnits(item),
          reason: ''
        };
      });
      setSelectedItems(initial);
    }
  }, [order, isRefurbished]);

  if (!order) return null;

  const handleRefurbishedSubmit = () => {
    const itemsToReturn = [];
    order.items.forEach(item => {
      const key = `${item.productId?._id || item.productId}-${item.variantId?._id || item.variantId}`;
      const state = selectedItems[key];
      if (state?.selected && remainingUnits(item) > 0) {
        itemsToReturn.push({
          productId: item.productId?._id || item.productId,
          variantId: item.variantId?._id || item.variantId,
          quantity: state.quantity,
          reason: state.reason.trim() || 'No reason provided'
        });
      }
    });

    if (itemsToReturn.length === 0) {
      toast.warn('Please select at least one item to return');
      return;
    }

    const formData = new FormData();
    formData.append('items', JSON.stringify(itemsToReturn));
    images.forEach(image => formData.append('images', image));
    onSubmit(formData);
  };

  const handleStandardSubmit = () => {
    const items = selectedReturnItems(units);
    if (!items.length) {
      toast.warn('Please select at least one item to return');
      return;
    }
    const formData = new FormData();
    formData.append('reason', reason.trim());
    formData.append('items', JSON.stringify(items));
    images.forEach(image => formData.append('images', image));
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg my-8">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <h3 className="font-extrabold text-gray-900">Request Return ({isRefurbished ? 'Refurbished Device' : 'Standard Product'})</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100">
            <Icon icon="solar:close-circle-bold" className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        <div className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {isRefurbished ? (
            <div className="space-y-4">
              <p className="text-xs font-bold text-gray-500 uppercase">Select items and quantity to return:</p>
              {order.items.filter(item => remainingUnits(item) > 0).map(item => {
                const prod = item.productId || {};
                const variant = item.variantId || {};
                const key = `${prod._id || prod}-${variant._id || variant}`;
                const state = selectedItems[key] || { selected: false, quantity: 1, reason: '' };

                return (
                  <div key={key} className="border border-gray-100 rounded-xl p-3 space-y-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={state.selected}
                        onChange={(e) => setSelectedItems(prev => ({
                          ...prev,
                          [key]: { ...prev[key], selected: e.target.checked }
                        }))}
                        className="rounded border-gray-300 text-primary-500 focus:ring-primary-500 w-4 h-4"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{prod.title}</p>
                        <p className="text-xs text-gray-500">{variant.title || 'Default variant'}</p>
                      </div>
                      <span className="text-sm font-bold text-gray-700">{formatCurrency(item.price || variant.price || 0)}</span>
                    </div>

                    {state.selected && (
                      <div className="pl-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-1">
                          <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Qty to Return</label>
                          <select
                            value={state.quantity}
                            onChange={(e) => setSelectedItems(prev => ({
                              ...prev,
                              [key]: { ...prev[key], quantity: parseInt(e.target.value) }
                            }))}
                            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-primary-500 font-semibold"
                          >
                            {Array.from({ length: remainingUnits(item) }, (_, i) => i + 1).map(q => (
                              <option key={q} value={q}>{q}</option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Reason</label>
                          <input
                            type="text"
                            placeholder="Reason for return..."
                            value={state.reason}
                            onChange={(e) => setSelectedItems(prev => ({
                              ...prev,
                              [key]: { ...prev[key], reason: e.target.value }
                            }))}
                            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-primary-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="mb-3">
                <ReturnItemPicker order={order} units={units} onChange={setUnits} />
              </div>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe why you want to return these items..."
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none resize-none focus:ring-2 focus:ring-primary-500"
              />
              <div className="mt-3">
                <label className="text-xs font-bold text-gray-500 uppercase block mb-1">
                  Product Images <span className="font-normal normal-case text-gray-400">(optional, up to 5)</span>
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => setImages(Array.from(e.target.files || []).slice(0, 5))}
                  className="block w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-semibold hover:file:bg-primary-100"
                />
                {imagePreviews.length > 0 && (
                  <div className="grid grid-cols-5 gap-2 mt-2">
                    {imagePreviews.map((preview, index) => (
                      <div key={`${preview.file.name}-${index}`} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                        <img src={preview.url} alt={preview.file.name} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImages(current => current.filter((_, imageIndex) => imageIndex !== index))}
                          aria-label={`Remove ${preview.file.name}`}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600"
                        >
                          <Icon icon="mdi:close" className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {isRefurbished && (
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase block mb-1">
                Product Images <span className="font-normal normal-case text-gray-400">(optional, up to 5)</span>
              </label>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple
                onChange={(e) => setImages(Array.from(e.target.files || []).slice(0, 5))}
                className="block w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-semibold hover:file:bg-primary-100" />
              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-5 gap-2 mt-2">
                  {imagePreviews.map((preview, index) => (
                    <div key={`${preview.file.name}-${index}`} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                      <img src={preview.url} alt={preview.file.name} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => setImages(current => current.filter((_, imageIndex) => imageIndex !== index))}
                        aria-label={`Remove ${preview.file.name}`} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600">
                        <Icon icon="mdi:close" className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!isRefurbished && (!reason.trim() || !selectedReturnItems(units).length) && (
            <p className="text-xs text-gray-500">Choose the quantity and write the reason to send the request.</p>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 text-sm">
              Cancel
            </button>
            <button
              onClick={isRefurbished ? handleRefurbishedSubmit : handleStandardSubmit}
              disabled={loading || (isRefurbished
                ? !Object.values(selectedItems).some((s) => s.selected)
                : !reason.trim() || !selectedReturnItems(units).length)}
              className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm"
            >
              {loading ? '…' : 'Submit Request'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════ */
export default function OrderDetailPage() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const isRefurbishedMode = searchParams.get('type') === 'refurbished';
  
  const router = useRouter();
  const { token } = useSelector((s) => s.auth);

  const [order, setOrder]               = useState(null);
  const [loading, setLoading]           = useState(true);
  const [enquiryModal, setEnquiryModal] = useState(false);
  const [enquiryLoading, setEnquiryLoading] = useState(false);
  const returnPeriod = useReturnWindow();
  const [returnModal, setReturnModal]   = useState(false);
  const [returnLoading, setReturnLoading] = useState(false);
  const [orderReturns, setOrderReturns] = useState([]); // newest first
  const [cancelling, setCancelling]     = useState(false);
  const [reviewPrompt, setReviewPrompt] = useState(null);

  const fetchOrder = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    try {
      const getUrl = isRefurbishedMode 
        ? `/refurbished/orders/${id}` 
        : `/e-commerce/orders/${id}`;

      const { data } = await axiosInstance.get(getUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) {
        const loadedOrder = data.order || data.orders || data.data;
        setOrder(loadedOrder);

        const reviewItem = loadedOrder?.items?.find(item => item.productId?.slug);
        const promptKey = `review-prompt-shown-${loadedOrder?._id || id}`;
        if (loadedOrder?.orderStatus === 'delivered' && reviewItem?.productId?.slug && !localStorage.getItem(promptKey)) {
          setReviewPrompt({
            productSlug: reviewItem.productId.slug,
            productTitle: reviewItem.productId.title || 'your purchased product',
            promptKey,
          });
        }
      }
      else { toast.error('Order not found'); router.push('/orders'); }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load order');
      router.push('/orders');
    } finally {
      setLoading(false);
    }
  }, [id, token, router, isRefurbishedMode]);

  useEffect(() => { fetchOrder(); }, [fetchOrder]);

  const fetchReturnStatus = useCallback(async () => {
    if (!token || !id) return;
    try {
      const getReturnsUrl = isRefurbishedMode 
        ? `/refurbished/orders/my-returns?orderId=${id}` 
        : `/e-commerce/orders/my-returns?orderId=${id}`;

      const { data } = await axiosInstance.get(getReturnsUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrderReturns(data.success ? data.data || [] : []);
    } catch {}
  }, [id, token, isRefurbishedMode]);

  useEffect(() => { fetchReturnStatus(); }, [fetchReturnStatus]);

  /* ── Cancel ── */
  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setCancelling(true);
    try {
      const cancelUrl = isRefurbishedMode 
        ? `/refurbished/orders/${id}/cancel` 
        : `/e-commerce/orders/${id}/cancel`;

      const { data } = await axiosInstance.put(cancelUrl, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (data.success) { toast.success(data.message || 'Order cancelled'); fetchOrder(); }
      else toast.error(data.message);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to cancel order');
    } finally {
      setCancelling(false);
    }
  };

  /* ── Return ── */
  const handleReturn = async (returnPayload) => {
    setReturnLoading(true);
    try {
      const returnUrl = isRefurbishedMode
        ? `/refurbished/orders/${id}/return`
        : `/e-commerce/orders/${id}/return`;

      const { data } = await axiosInstance.post(returnUrl, returnPayload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });
      if (data.success) {
        toast.success('Return request submitted');
        setReturnModal(false);
        fetchReturnStatus();
        fetchOrder();
      } else toast.error(data.message);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to submit return request');
    } finally {
      setReturnLoading(false);
    }
  };

  /* ── Enquiry ──
     sellerId comes from OrderEnquiryModal's seller picker (defaults to the
     first seller on the order when there's only one) — this order can hold
     items from more than one seller, so it must be explicit rather than
     silently guessed. */
  const handleEnquiry = async ({ subject, message, sellerId }) => {
    if (!sellerId) { toast.error('Seller information not available'); return; }
    setEnquiryLoading(true);
    try {
      const { data } = await axiosInstance.post(
        '/customer/queries',
        { orderId: id, queryType: 'order', subject, message, sellerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success('Message sent to seller!');
        setEnquiryModal(false);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send message');
    } finally {
      setEnquiryLoading(false);
    }
  };

  /* ── Loading ── */
  if (loading || !order) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Icon icon="svg-spinners:180-ring-with-bg" className="w-10 h-10 text-primary-500" />
          <p className="text-gray-400 text-sm">Loading order details…</p>
        </div>
      </div>
    );
  }

  const statusCfg = ORDER_STATUS[order.orderStatus?.toLowerCase()] || ORDER_STATUS.pending;
  const addr = order.shippingAddress || {};
  const currentStepIdx = TIMELINE_STEPS.indexOf(order.orderStatus?.toLowerCase());
  const isCancelled = order.orderStatus === 'cancelled';
  const subtotal = itemsBeforeCoupon(order);
  // only shipping that is really part of the total: the courier fee a seller pays is not the customer's
  const shippingCharged = Math.max(0, Math.round(((order.totalAmount || 0) - (subtotal - couponDiscount(order) - (order.discount || 0))) * 100) / 100);
  const shipment = isRefurbishedMode ? order.shipment : null;
  const shipmentCreated = shipment?.status === 'created';

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/orders')}
            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            <Icon icon="solar:arrow-left-bold" className="w-5 h-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-gray-900">Order Details</h1>
            <p className="text-gray-400 text-sm font-mono mt-0.5">{order.orderId || order.orderNo}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentBadge status={order.paymentStatus} />
          <InvoiceGenerator order={order} />
        </div>
      </div>

      {/* ── Order Timeline (not shown for cancelled) ── */}
      {!isCancelled && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
          <div className="flex items-center justify-between relative">
            {/* connector line */}
            <div className="absolute left-0 right-0 top-5 h-0.5 bg-gray-100 -z-0 mx-10" />
            {TIMELINE_STEPS.map((step, i) => {
              const done    = i <= currentStepIdx;
              const current = i === currentStepIdx;
              const cfg = ORDER_STATUS[step];
              return (
                <div key={step} className="flex flex-col items-center gap-1.5 relative z-10">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                    done
                      ? 'bg-primary-500 border-primary-500 text-white shadow-md shadow-primary-500/30'
                      : 'bg-white border-gray-200 text-gray-300'
                  } ${current ? 'ring-4 ring-primary-100' : ''}`}>
                    <Icon icon={cfg.icon} className="w-5 h-5" />
                  </div>
                  <span className={`text-[10px] font-bold capitalize ${done ? 'text-primary-600' : 'text-gray-400'}`}>
                    {cfg.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT: Order Items ── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Items list */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-2">
              <Icon icon="solar:box-bold-duotone" className="w-5 h-5 text-gray-400" />
              <h2 className="font-bold text-gray-900">
                Order Items <span className="text-gray-400 font-normal ml-1">({order.items?.length || 0})</span>
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {order.items?.map((item, i) => {
                const product = item.productId;
                const imgUrl  = product?.images?.[0]?.url;
                const itemTotal = (item.price || 0) * (item.quantity || 1);
                return (
                  <div key={i} className="flex gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-gray-100 flex-shrink-0">
                      {imgUrl ? (
                        <img src={imgUrl} alt={product?.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-200">
                          <Icon icon="solar:gallery-bold" className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {product?.slug ? (
                        <Link
                          href={isRefurbishedMode ? `/refurbish/${product.slug}` : `/product/${product.slug}`}
                          className="font-semibold text-gray-900 hover:text-primary-600 transition-colors text-sm line-clamp-1"
                        >
                          {product?.title || 'Unknown Product'}
                        </Link>
                      ) : (
                        <p className="font-semibold text-gray-900 text-sm line-clamp-1">{product?.title || 'Refurbished Device'}</p>
                      )}
                      {/* Variant label — standard orders use item.variant, refurbished use item.variantId */}
                      {(item.variant || item.variantId?.title) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {item.variantId?.title ||
                            (typeof item.variant === 'object'
                              ? Object.entries(item.variant).map(([k, v]) => `${k}: ${v}`).join(' · ')
                              : item.variant)}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-xs font-semibold text-gray-600 bg-white px-2 py-0.5 rounded-lg border border-gray-200">
                          Qty: {item.quantity || 1}
                        </span>
                        <span className="text-xs text-gray-400">{formatCurrency(item.price || 0)} each</span>
                      </div>
                      {/* one button per delivered product */}
                      {order.orderStatus === 'delivered' && product?.slug &&
                        order.items.findIndex((other) => other.productId?.slug === product.slug) === order.items.indexOf(item) && (
                          <OrderItemReviewButton slug={product.slug} productTitle={product.title} base={isRefurbishedMode ? REVIEW_BASE.refurbished : REVIEW_BASE.marketplace} />
                        )}
                    </div>
                    <div className="text-right flex-shrink-0 self-center">
                      <p className="font-bold text-gray-900">{formatCurrency(itemTotal)}</p>
                      <OrderStatusBadge status={item.itemStatus || order.orderStatus} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shipment Tracking */}
          {shipmentCreated && (
            <div className="bg-white rounded-2xl border border-cyan-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-cyan-50 flex items-center gap-2">
                <Icon icon="solar:delivery-bold-duotone" className="w-5 h-5 text-cyan-500" />
                <h2 className="font-bold text-gray-900">Shipment Tracking</h2>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Active</span>
              </div>
              <div className="p-5 space-y-3">
                {shipment.trackingNumber && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-400 uppercase">Tracking No.</span>
                    <span className="font-mono font-bold text-violet-700 text-xs">{shipment.trackingNumber}</span>
                  </div>
                )}
                {isRealTrackingUrl(shipment.trackingUrl) && (
                  <a href={shipment.trackingUrl} target="_blank" rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 bg-cyan-50 hover:bg-cyan-100 text-cyan-700 text-xs font-bold py-2.5 rounded-xl transition-colors">
                    <Icon icon="mdi:map-search-outline" className="w-4 h-4" /> Track My Shipment
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Shipping Address */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-2">
              <Icon icon="solar:map-point-bold-duotone" className="w-5 h-5 text-gray-400" />
              <h2 className="font-bold text-gray-900">Shipping Address</h2>
            </div>
            <div className="p-5">
              {addr.fullName || addr.name ? (
                <div className="space-y-1 text-sm text-gray-700">
                  <p className="font-semibold text-gray-900">{addr.fullName || addr.name}</p>
                  {addr.phone && <p className="text-gray-500">{addr.phone}</p>}
                  {(addr.addressLine || addr.street) && <p>{addr.addressLine || addr.street}</p>}
                  {(addr.area || addr.state) && <p>{addr.area || addr.state}</p>}
                  {addr.city && <p className="font-medium">{addr.city}</p>}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">No shipping address on record</p>
              )}
            </div>
          </div>
        </div>

        {/* ── RIGHT: Summary + Actions ── */}
        <div className="space-y-4">

          {/* Order Info */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-50">
              <h2 className="font-bold text-gray-900">Order Info</h2>
            </div>
            <div className="p-5 space-y-3 text-sm">
              {[
                { label: 'Order ID', value: order.orderId, mono: true },
                { label: 'Order No.', value: order.orderNo, mono: true },
                { label: 'Date', value: moment(order.createdAt).format('DD MMM YYYY, hh:mm A') },
                { label: 'Payment', value: order.paymentMethod || 'Card' },
              ].map(({ label, value, mono }) => value ? (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-gray-400">{label}</span>
                  <span className={`font-semibold text-gray-800 ${mono ? 'font-mono text-xs' : ''}`}>{value}</span>
                </div>
              ) : null)}
            </div>
          </div>

          {/* Price Summary */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-50">
              <h2 className="font-bold text-gray-900">Price Summary</h2>
            </div>
            <div className="p-5 space-y-2.5 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <CouponDiscountRow order={order} />
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>{shippingCharged > 0 ? formatCurrency(shippingCharged) : 'Free'}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-gray-100">
                <span>Total</span>
                <span>{formatCurrency(order.totalAmount || 0)}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-2.5">
            {/* Contact button — seller for standard and refurbished */}
            <button
              onClick={() => {
                if (!token) { toast.error('Please log in first'); return; }
                setEnquiryModal(true);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 font-bold rounded-xl text-sm transition-colors"
            >
              <Icon icon="solar:chat-round-dots-bold-duotone" className="w-4 h-4" />
              Contact Seller
            </button>

            {/* View all messages */}
            <Link
              href="/messages"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 font-semibold rounded-xl text-sm transition-colors"
            >
              <Icon icon="solar:chat-square-bold-duotone" className="w-4 h-4" />
              My Messages
            </Link>

            {/* Cancel (pending only) */}
            {order.orderStatus === 'pending' && (
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-600 border border-red-100 font-semibold rounded-xl text-sm transition-colors"
              >
                {cancelling
                  ? <><Icon icon="svg-spinners:180-ring-with-bg" className="w-4 h-4" /> Cancelling...</>
                  : <Icon icon="solar:close-circle-bold-duotone" className="w-4 h-4" />
                }
                {!cancelling && 'Cancel Order'}
              </button>
            )}

            {/* Request Return / Return Status (delivered only) */}
            {order.orderStatus === 'delivered' && (() => {
              // orders can be returned in parts
              const latest = orderReturns[0];
              const canAsk = canRequestReturn(order, orderReturns, returnPeriod);
              return (
                <>
                  {orderReturns.map((ret) => {
                    const cfg = RETURN_STATUS_CFG[ret.returnStatus] || {
                      label: ret.returnStatus,
                      bg: 'bg-gray-50 text-gray-600 border-gray-200',
                      icon: 'solar:refresh-bold-duotone',
                    };
                    return (
                      <div key={ret._id || ret.returnNo} className={`w-full flex flex-col gap-1 px-4 py-3 rounded-xl border text-sm ${cfg.bg}`}>
                        <div className="flex items-center gap-2 font-semibold">
                          <Icon icon={cfg.icon} className="w-4 h-4" />
                          {cfg.label}
                        </div>
                        <p className="text-xs opacity-75">
                          Return #{ret.returnNo || '—'} · {ret.createdAt ? new Date(ret.createdAt).toLocaleDateString() : ''}
                        </p>
                        <p className="text-xs opacity-75">
                          {ret.productName || ret.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ')}
                          {' · '}
                          {formatCurrency(ret.price ?? ret.items?.reduce((sum, i) => sum + i.price * i.quantity, 0) ?? 0)}
                        </p>
                        {ret.returnStatus === 'rejected' && ret.rejectionReason && (
                          <p className="text-xs font-semibold">Reason: {ret.rejectionReason}</p>
                        )}
                        {isRefurbishedMode && ret.returnStatus !== 'rejected' && (
                          <p className="text-xs font-semibold">
                            {ret.paymentStatus === 'REFUNDED' ? 'Refunded' : 'Refund amount'}: {formatCurrency(returnAmounts(ret).refund)}
                            {returnAmounts(ret).courier > 0 && ` (courier fee ${formatCurrency(returnAmounts(ret).courier)} is not refunded)`}
                          </p>
                        )}
                        {ret.returnStatus === 'approved' && ret.paymentStatus && (
                          <p className="text-xs font-semibold">{ret.paymentStatus === 'REFUNDED' ? 'Refund sent to your card' : 'Your refund is being processed'}</p>
                        )}
                      </div>
                    );
                  })}
                  {returnPeriodOver(order, returnPeriod) && (
                    <p className="w-full text-center text-xs font-semibold text-gray-500">
                      {returnPeriod?.ms > 0 ? `Returns are possible for ${returnPeriod.label} after delivery. This period has ended.` : 'Returns are not available.'}
                    </p>
                  )}
                  {canAsk && (
                    <button
                      onClick={() => setReturnModal(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-100 font-semibold rounded-xl text-sm transition-colors"
                    >
                      <Icon icon="solar:inbox-in-bold-duotone" className="w-4 h-4" />
                      {latest ? 'Request Another Return' : 'Request Return'}
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Modals */}
      {enquiryModal && (
        <OrderEnquiryModal
          order={order}
          onClose={() => setEnquiryModal(false)}
          onSubmit={handleEnquiry}
          loading={enquiryLoading}
        />
      )}

      {returnModal && (
        <ReturnRequestModal
          order={order}
          onClose={() => setReturnModal(false)}
          onSubmit={handleReturn}
          loading={returnLoading}
        />
      )}

      {reviewPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl p-6 text-center">
            <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
              <Icon icon="solar:star-bold-duotone" className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold text-gray-900">How was your order?</h2>
            <p className="mt-2 text-sm text-gray-500">Your order is delivered. Share your experience with {reviewPrompt.productTitle}.</p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(reviewPrompt.promptKey, 'true');
                  setReviewPrompt(null);
                }}
                className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(reviewPrompt.promptKey, 'true');
                  router.push(`/${isRefurbishedMode ? 'refurbish' : 'product'}/${reviewPrompt.productSlug}?review=1`);
                }}
                className="flex-1 rounded-xl bg-primary-600 py-3 text-sm font-bold text-white hover:bg-primary-700"
              >
                Review Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
