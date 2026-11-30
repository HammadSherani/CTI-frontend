'use client';

import { useState, useEffect, useMemo } from 'react';
import { Icon } from '@iconify/react';
import { Link, useRouter } from '@/i18n/navigation';
import { useSearchParams } from 'next/navigation';
import { useSelector, useDispatch } from 'react-redux';
import axiosInstance from '@/config/axiosInstance';
import { toast } from 'react-toastify';
import { removeFromCart, clearCart, fetchCart } from '@/store/cart';
import { clearRefurbishedCart } from '@/store/refurbishedCart';
import * as yup from 'yup';
import { Country, State, City } from 'country-state-city';
import LoginModal from './LoginModal';
import Select from 'react-select';
import InvoiceGenerator from '@/components/website/InvoiceGenerator';
import PhoneInput from '@/components/common/PhoneInput';
import { nationalDigits } from '@/helper/phone';
import { formatCurrency } from '@/helper/currencyFormatter';
import CheckoutCoupon from '@/components/coupons/CheckoutCoupon';

// Delivery and courier labels work in Turkey only; the form keeps the 10 digit national number
const toTurkishMobile = (value) => {
  const digits = String(value || '').replace(/\D/g, '').replace(/^00/, '').replace(/^90(?=5)/, '').replace(/^0/, '');
  return /^5\d{9}$/.test(digits) ? digits : '';
};

// Card details stay in memory only: they are never written to (or read from) the browser's storage
const CARD_FIELDS = ['cardHolder', 'cardNumber', 'expiry', 'cvv'];
const withoutCard = (data) => Object.fromEntries(Object.entries(data).filter(([key]) => !CARD_FIELDS.includes(key)));

// ── Yup Validation Schema ─────────────────────────────────────────────────────
const checkoutSchema = yup.object().shape({
  firstName: yup.string().required('First Name is required'),
  lastName: yup.string().required('Last Name is required'),
  email: yup.string().email('Valid email is required').required('Email is required'),
  phone: yup
    .string()
    .matches(/^5[0-9]{9}$/, 'Phone must be a valid Turkish number starting with 5 (e.g. 5XXXXXXXXX)')
    .required('Phone is required'),
  address: yup.string().required('Address is required'),
  countryCode: yup.string().oneOf(['TR'], 'Only Turkey is supported currently').required('Country is required'),
  stateCode: yup.string().required('State / Province is required'),
  city: yup.string().required('City is required'),
  postalCode: yup.string().matches(/^[0-9]*$/, 'Postal Code must contain only numbers').nullable(),
});

// ── Select Styles Helper ──────────────────────────────────────────────────────
const selectCls = (hasError) =>
  `w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none transition-colors appearance-none bg-white ${hasError ? 'border-red-400 focus:border-red-500' : 'border-gray-200 focus:border-primary-400'
  }`;

const customSelectStyles = (hasError) => ({
  control: (base, state) => ({
    ...base,
    paddingLeft: '32px',
    borderRadius: '0.75rem',
    borderWidth: '1px',
    borderColor: hasError ? '#f87171' : state.isFocused ? '#ff9f32' : '#e5e7eb',
    boxShadow: 'none',
    minHeight: '44px',
    backgroundColor: state.isDisabled ? '#f9fafb' : '#ffffff',
    '&:hover': {
      borderColor: hasError ? '#f87171' : '#ff9f32',
    }
  }),
  singleValue: (base) => ({
    ...base,
    color: '#1f2937',
    fontWeight: '500'
  }),
  valueContainer: (base) => ({ ...base, padding: '2px 8px' }),
  input: (base) => ({ ...base, margin: 0, padding: 0 }),
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (base) => ({ ...base, color: '#9ca3af', padding: '8px' }),
  menu: (base) => ({ ...base, zIndex: 9999, borderRadius: '0.75rem', overflow: 'hidden' }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected ? '#ff820a' : state.isFocused ? '#ff9f32' : 'transparent',
    color: (state.isSelected || state.isFocused) ? 'white' : '#1f2937',
    cursor: 'pointer',
    fontSize: '14px',
    '&:active': { backgroundColor: '#ff6900' }
  })
});

// ── Main Component ────────────────────────────────────────────────────────────
export default function CheckoutPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();
  const { token, isAuthenticated } = useSelector(s => s.auth);
  const auth = useSelector(s => s.auth);
  const userRole = auth?.userType || auth?.user?.role || null;
  const type = searchParams.get('type');
  const isRefurbished = type === 'refurbished';
  // An order can only ever belong to one seller (enforced backend-side too) —
  // the cart page always links here with a sellerId for a normal-ecom
  // checkout; only Buy Now / direct-items skip this.
  const sellerId = searchParams.get('sellerId');

  const standardCartItems = useSelector(s => s.cart?.items || []);
  const standardCartId = useSelector(s => s.cart?.cartId);

  const refurbishedCartItems = useSelector(s => s.refurbishedCart?.items || []);
  const refurbishedCartId = useSelector(s => s.refurbishedCart?.cartId);

  const resolveId = (v) => (v && typeof v === 'object') ? v._id : v;

  const allCartItems = isRefurbished ? refurbishedCartItems : standardCartItems;
  // Only this seller's items go into this checkout — the rest stay in the
  // cart for a separate checkout.
  // the same list until the cart changes, so the summary is not rebuilt on every render
  const cartItems = useMemo(
    () => ((!isRefurbished && sellerId)
      ? allCartItems.filter(item => resolveId(item.productId?.sellerId) === sellerId)
      : allCartItems),
    [allCartItems, sellerId, isRefurbished]
  );
  const cartId = isRefurbished ? refurbishedCartId : standardCartId;

  // Anything NOT covered by this checkout — other sellers in the same cart,
  // plus the other cart type entirely — surfaced so nothing silently gets
  // left behind with no indication.
  const otherSellerItemsCount = (!isRefurbished && sellerId)
    ? allCartItems.length - cartItems.length
    : 0;
  const otherCartItems = isRefurbished ? standardCartItems : refurbishedCartItems;
  const otherCheckoutLink = isRefurbished ? '/checkout' : '/checkout?type=refurbished';
  const otherCheckoutLabel = isRefurbished ? 'Marketplace' : 'Refurbished';

  const [errors, setErrors] = useState({});
  const isBuyNow = searchParams.get('buyNow') === 'true';
  const slug = searchParams.get('slug');
  const queryVariantId = searchParams.get('variantId');
  const queryQuantity = parseInt(searchParams.get('quantity') || '1');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState([]);
  const [subTotal, setSubTotal] = useState(0);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [coupon, setCoupon] = useState(null); // { code, discount, total, percent }

  const [paymentMethod, setPaymentMethod] = useState();

  // ── Form State ──────────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    firstName: auth?.user?.firstName || auth?.user?.name || '',
    lastName: auth?.user?.lastName || '',
    email: auth?.user?.email || '',
    phone: toTurkishMobile(auth?.user?.phone),
    address: '',
    // Location
    countryCode: 'TR',
    country: 'Turkey',
    stateCode: '',
    state: '',
    city: '',
    postalCode: '',
    // Card
    cardHolder: auth?.user?.firstName || auth?.user?.name || '',
    cardNumber: '',
    expiry: '',
    cvv: '',
  });

  // ── All countries list (static, from country-state-city) ────────────────────
  const allCountries = useMemo(() => Country.getAllCountries(), []);

  // ── States for selected country ──────────────────────────────────────────────
  const stateList = useMemo(
    () => (form.countryCode ? State.getStatesOfCountry(form.countryCode) : []),
    [form.countryCode]
  );

  // ── Cities for selected state ────────────────────────────────────────────────
  const cityList = useMemo(
    () =>
      form.countryCode && form.stateCode
        ? City.getCitiesOfState(form.countryCode, form.stateCode)
        : [],
    [form.countryCode, form.stateCode]
  );

  // ── Districts the courier accepts (the static list also has names that are not districts) ──
  const [courierDistricts, setCourierDistricts] = useState({ province: '', names: [] });

  useEffect(() => {
    if (!form.state) return undefined;
    let cancelled = false;
    axiosInstance
      .get('/e-commerce/geo/districts', { params: { province: form.state } })
      .then(({ data }) => {
        if (!cancelled && data.data?.length) setCourierDistricts({ province: form.state, names: data.data });
      })
      .catch(() => { }); // the static list stays in use
    return () => { cancelled = true; };
  }, [form.state]);

  const fromCourier = courierDistricts.province === form.state && courierDistricts.names.length > 0;
  const districtNames = fromCourier ? courierDistricts.names : cityList.map(c => c.name);

  // a name saved earlier that is not a district has to be chosen again
  useEffect(() => {
    if (fromCourier && form.city && !courierDistricts.names.includes(form.city)) {
      setForm(f => ({ ...f, city: '' }));
    }
  }, [fromCourier, courierDistricts, form.city]);

  // ── Persist form to localStorage ─────────────────────────────────────────────
  useEffect(() => {
    const savedForm = localStorage.getItem('checkout_form_data');
    if (savedForm) {
      try {
        const parsed = JSON.parse(savedForm);
        setForm(f => ({
          ...f,
          ...withoutCard(parsed), // also ignores a card saved by the earlier version
          countryCode: parsed.countryCode || 'TR',
          country: parsed.country || 'Turkey',
          email: auth?.user?.email || parsed.email || '',
          firstName: auth?.user?.firstName || parsed.firstName || '',
          lastName: auth?.user?.lastName || parsed.lastName || '',
          phone: toTurkishMobile(auth?.user?.phone) || parsed.phone || '',
        }));
      } catch (_) { }
    }
  }, [auth?.user]);

  useEffect(() => {
    localStorage.setItem('checkout_form_data', JSON.stringify(withoutCard(form)));
  }, [form]);

  // ── Load items (Buy Now vs Cart) ──────────────────────────────────────────────
  useEffect(() => {
    if (isBuyNow && slug) {
      const fetchUrl = isRefurbished
        ? `/public/refurbished-devices/products/${slug}`
        : `/e-commerce/products/${slug}`;

      axiosInstance.get(fetchUrl)
        .then(res => {
          const product = isRefurbished ? res.data.data : res.data.data.product;
          const variants = isRefurbished ? (res.data.data.variants || []) : res.data.data.variants;
          const variant = queryVariantId ? variants.find(v => v._id === queryVariantId) : variants[0];
          if (!product || !variant) {
            toast.error('Product or variant not found');
            router.push('/');
            return;
          }
          if (!isRefurbished && (product.sellerId === auth?.user?._id || product.sellerId === auth?.user?.id)) {
            toast.error('You cannot buy your own product');
            router.push('/');
            return;
          }
          let price = variant.discountPrice || variant.sellingPrice || variant.price || 0;
          if (isRefurbished && product.flashDeal) {
            price = price * (1 - product.flashDeal.discountPercentage / 100);
          }
          setItems([{ productId: product._id, productDetails: product, variantId: variant._id, variantDetails: variant, quantity: queryQuantity, price }]);
          setSubTotal(price * queryQuantity);
          setLoading(false);
        })
        .catch(() => { toast.error('Failed to load product details'); router.push('/'); });
    } else {
      let currentSubTotal = 0;
      const formattedItems = cartItems.map(item => {
        const pDetails = item.productId || item;
        const vDetails = item.variantId || item;
        let price = vDetails.discountPrice || vDetails.sellingPrice || vDetails.price || pDetails.summary?.minSalePrice || 0;
        if (isRefurbished && pDetails.flashDeal) {
          price = price * (1 - pDetails.flashDeal.discountPercentage / 100);
        }
        currentSubTotal += price * item.quantity;
        return {
          productId: pDetails._id || pDetails,
          productDetails: pDetails,
          variantId: vDetails._id || vDetails,
          variantDetails: vDetails,
          quantity: item.quantity,
          price,
        };
      });
      setItems(formattedItems);
      setSubTotal(currentSubTotal);
      setLoading(false);
    }
  }, [isBuyNow, slug, queryVariantId, queryQuantity, cartItems, auth, router, isRefurbished]);

  // ── Customer pays no shipping ─────────────────────────────────────────────────
  const TOTAL = coupon ? coupon.total : subTotal;

  // ── Form Handlers ─────────────────────────────────────────────────────────────
  const handleForm = (e) => {
    const { name, value } = e.target;
    if (name === 'cardNumber') {
      const digits = value.replace(/\D/g, '').slice(0, 16);
      const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
      setForm(f => ({ ...f, cardNumber: formatted }));
      return;
    }
    if (name === 'expiry') {
      const digits = value.replace(/\D/g, '').slice(0, 4);
      const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      setForm(f => ({ ...f, expiry: formatted }));
      return;
    }
    if (name === 'cvv') {
      setForm(f => ({ ...f, cvv: value.replace(/\D/g, '').slice(0, 3) }));
      return;
    }
    setForm(f => ({ ...f, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleCountryChange = (selectedOption) => {
    const isoCode = selectedOption?.value || '';
    const countryObj = allCountries.find(c => c.isoCode === isoCode);
    setForm(f => ({ ...f, countryCode: isoCode, country: countryObj?.name || '', stateCode: '', state: '', city: '' }));
    setErrors(prev => ({ ...prev, countryCode: '', stateCode: '', city: '' }));
  };

  const handleStateChange = (selectedOption) => {
    const code = selectedOption?.value || '';
    const stateObj = stateList.find(s => s.isoCode === code);
    setForm(f => ({ ...f, stateCode: code, state: stateObj?.name || '', city: '' }));
    setErrors(prev => ({ ...prev, stateCode: '', city: '' }));
  };

  const handleCityChange = (selectedOption) => {
    const cityName = selectedOption?.value || '';
    setForm(f => ({ ...f, city: cityName }));
    setErrors(prev => ({ ...prev, city: '' }));
  };

  // ── Place Order ───────────────────────────────────────────────────────────────
  const handlePlaceOrder = async () => {
    // Only customers can place orders
    if (userRole && userRole !== 'customer') {
      toast.error('Only customers can place orders');
      return;
    }
    try {
      await checkoutSchema.validate(form, { abortEarly: false });
    } catch (err) {
      const fieldErrors = {};
      err.inner.forEach(e => { fieldErrors[e.path] = e.message; });
      setErrors(fieldErrors);
      toast.error(err.inner[0].message);
      return;
    }
    if (!paymentMethod) {
      toast.error('Please select a payment method');
      return;
    }
    if (paymentMethod === 'card') {
      if (!form.cardHolder || !form.cardNumber || !form.expiry || !form.cvv) {
        toast.error('Please fill in all card details');
        return;
      }
    }
    if (!token) {
      setIsLoginModalOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        shippingAddress: {
          fullName: `${form.firstName} ${form.lastName}`.trim(),
          phone: form.phone,
          country: form.country,
          countryCode: form.countryCode,
          state: form.state,
          stateCode: form.stateCode,
          city: form.city,
          area: form.city,
          addressLine: form.address,
          postalCode: form.postalCode || null,
        },
        paymentMethod: paymentMethod,
        ...(coupon ? { couponCode: coupon.code } : {}),
      };

      if (paymentMethod === 'card') {
        payload.cardHolder = form.cardHolder;
        payload.cardNumber = form.cardNumber.replace(/\s/g, '');
        const [month, year] = form.expiry.split('/');
        payload.expireMonth = month;
        payload.expireYear = `20${year}`;
        payload.cvc = form.cvv;
      }

      if (isBuyNow || !cartId) {
        payload.items = items.map(i => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity }));
      } else {
        payload.cartId = cartId;
        if (!isRefurbished && sellerId) payload.sellerId = sellerId;
      }

      const orderCreateUrl = isRefurbished
        ? '/refurbished/orders/create'
        : '/e-commerce/orders/create';

      const res = await axiosInstance.post(orderCreateUrl, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data.success) {
        toast.success('Order placed successfully!');
        if (otherSellerItemsCount > 0) {
          toast.info(
            <span>
              You still have {otherSellerItemsCount} item{otherSellerItemsCount > 1 ? 's' : ''} from other sellers in your cart —{' '}
              <Link href="/cart" className="underline font-semibold">checkout separately</Link> to order them.
            </span>,
            { autoClose: 10000 }
          );
        } else if (otherCartItems.length > 0) {
          toast.info(
            <span>
              You still have {otherCartItems.length} item{otherCartItems.length > 1 ? 's' : ''} in your {otherCheckoutLabel} cart —{' '}
              <Link href={otherCheckoutLink} className="underline font-semibold">checkout separately</Link> to order them.
            </span>,
            { autoClose: 10000 }
          );
        }
        localStorage.removeItem('checkout_form_data');

        if (isRefurbished) {
          dispatch(clearRefurbishedCart());
          if (!isBuyNow && token) {
            try {
              await axiosInstance.delete('/refurbished/cart/my-cart/clear', { headers: { Authorization: `Bearer ${token}` } });
            } catch (_) { }
          }
        } else if (otherSellerItemsCount > 0) {
          // Only this seller's items were ordered — the backend already
          // removed just those from the cart, so refresh instead of clearing
          // everything (other sellers' items must stay).
          if (token) dispatch(fetchCart());
        } else {
          dispatch(clearCart());
          if (!isBuyNow && token) {
            try {
              await axiosInstance.delete('/e-commerce/cart/my-cart/clear', { headers: { Authorization: `Bearer ${token}` } });
            } catch (_) { }
          }
        }

        // Navigation: Redirect to specific order detail page
        const orderId = res.data.order?._id;
        if (orderId) {
          setOrderSuccess({
            ...res.data.order,
            hasOtherItems: (otherSellerItemsCount > 0 || otherCartItems.length > 0)
          });
        } else {
          if (otherSellerItemsCount > 0 || otherCartItems.length > 0) {
            router.push('/cart');
          } else {
            router.push(isRefurbished ? '/orders?type=refurbished' : '/orders');
          }
        }
      } else {
        toast.error(res.data.message || 'Failed to place order');
      }
    } catch (err) {
      toast.error(err.response?.data?.iyzicoMessage || err.response?.data?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Icon icon="mdi:loading" className="animate-spin text-4xl text-primary-500" />
          <p className="text-sm text-gray-400">Loading checkout…</p>
        </div>
      </div>
    );
  }

  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white max-w-lg w-full rounded-3xl shadow-xl overflow-hidden border border-gray-100 p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Icon icon="mdi:check-circle" className="text-5xl text-green-500" />
          </div>
          <h2 className="text-3xl font-black text-gray-900 mb-2">Order Successful!</h2>
          <p className="text-gray-500 mb-6">Your order #{orderSuccess.orderNo || orderSuccess._id} has been placed.</p>

          <div className="bg-gray-50 rounded-2xl p-6 mb-8 border border-gray-100 text-left">
            <h3 className="font-bold text-gray-800 mb-4 border-b pb-2">Order Summary</h3>
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-500">Total Amount:</span>
              <span className="font-bold text-primary-600">
                {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(orderSuccess.totalPrice || orderSuccess.totalAmount || TOTAL)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Payment Status:</span>
              <span className="font-semibold text-green-600 capitalize">{orderSuccess.paymentStatus?.toLowerCase() || 'Paid'}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <InvoiceGenerator order={orderSuccess} className="w-full justify-center py-3 text-base" />
            <button
              onClick={() => {
                if (orderSuccess.hasOtherItems) {
                  router.push('/cart');
                } else {
                  router.push(isRefurbished ? `/orders/${orderSuccess._id}?type=refurbished` : `/orders/${orderSuccess._id}`);
                }
              }}
              className="w-full py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors"
            >
              {orderSuccess.hasOtherItems ? 'Continue to Cart' : 'View Order Details'}
            </button>
            <Link href="/" className="w-full py-3 text-primary-600 font-bold hover:underline transition-all">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-400 mb-8">
        <Link href="/" className="hover:text-primary-500 transition-colors">Home</Link>
        <Icon icon="mdi:chevron-right" />
        <Link href="/cart" className="hover:text-primary-500 transition-colors">Cart</Link>
        <Icon icon="mdi:chevron-right" />
        <span className="text-gray-700 font-medium">Checkout</span>
      </nav>
      {/* 
      {otherSellerItemsCount > 0 && (
        <div className="mb-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4">
          <Icon icon="mdi:information-outline" className="text-amber-500 text-xl flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            This checkout only covers this seller's items. You also have {otherSellerItemsCount} item{otherSellerItemsCount > 1 ? 's' : ''} from other sellers in your cart —
            {' '}<Link href="/cart" className="underline font-semibold">check those out separately</Link>.
          </p>
        </div>
      )}

      {otherCartItems.length > 0 && (
        <div className="mb-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4">
          <Icon icon="mdi:information-outline" className="text-amber-500 text-xl flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            This checkout only covers your <span className="font-bold">{isRefurbished ? 'Refurbished' : 'Marketplace'}</span> items.
            You also have {otherCartItems.length} item{otherCartItems.length > 1 ? 's' : ''} in your <span className="font-bold">{otherCheckoutLabel}</span> cart —
            {' '}<Link href={otherCheckoutLink} className="underline font-semibold">check those out separately</Link>.
          </p>
        </div>
      )} */}

      <div className="flex flex-col lg:flex-row gap-8 items-start">

        {/* ── LEFT: Shipping + Payment ── */}
        <div className="flex-1 min-w-0 space-y-6">

          {/* ── Shipping Address ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-base font-extrabold text-gray-800 mb-5 flex items-center gap-2">
              <Icon icon="mdi:map-marker-outline" className="text-primary-500 text-xl" />
              Shipping Address
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* First + Last Name */}
              {[
                { label: 'First Name', name: 'firstName', placeholder: 'John', icon: 'mdi:account-outline' },
                { label: 'Last Name', name: 'lastName', placeholder: 'Doe', icon: 'mdi:account-outline' },
              ].map(f => (
                <div key={f.name}>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">{f.label} *</label>
                  <div className="relative">
                    <Icon icon={f.icon} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                    <input
                      type="text" name={f.name} value={form[f.name]} onChange={handleForm}
                      placeholder={f.placeholder}
                      className={`w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none transition-colors ${errors[f.name] ? 'border-red-400' : 'border-gray-200 focus:border-primary-400'}`}
                    />
                  </div>
                  {errors[f.name] && <p className="mt-1 text-xs text-red-500">{errors[f.name]}</p>}
                </div>
              ))}

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email *</label>
                <div className="relative">
                  <Icon icon="mdi:email-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                  <input type="email" name="email" value={form.email} onChange={handleForm} disabled={!!token} placeholder="john@email.com"
                    className={`w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary-400 transition-colors ${!!token ? 'bg-gray-50 cursor-not-allowed' : ''}`} />
                </div>
              </div>


              {/* Phone */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                  Phone Number (Turkey Only) *
                </label>
                <PhoneInput
                  name="phone"
                  aria-label="Phone number"
                  value={form.phone}
                  onChange={(v) => { setForm(f => ({ ...f, phone: nationalDigits(v) })); setErrors(p => ({ ...p, phone: '' })); }}
                  hasError={Boolean(errors.phone)}
                  className="!rounded-xl"
                />
                {errors.phone ? (
                  <p className="mt-1 text-xs text-red-500">{errors.phone}</p>
                ) : (
                  <p className="mt-1 text-[10px] text-gray-400">Must start with 5 and be 10 digits long (e.g. 5551234567)</p>
                )}
              </div>

              {/* Address Line — full width */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Street Address *</label>
                <div className="relative">
                  <Icon icon="mdi:home-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                  <input type="text" name="address" value={form.address} onChange={handleForm} placeholder="House #, Street, Area"
                    className={`w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none transition-colors ${errors.address ? 'border-red-400' : 'border-gray-200 focus:border-primary-400'}`} />
                </div>
                {errors.address && <p className="mt-1 text-xs text-red-500">{errors.address}</p>}
              </div>

              {/* ── Country Dropdown ── */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Country *</label>
                <div className="relative">
                  <Icon icon="mdi:earth" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base z-10 pointer-events-none" />
                  <Select
                    options={allCountries.map(c => ({ value: c.isoCode, label: `${c.flag ? `${c.flag} ` : ''}${c.name}` }))}
                    value={allCountries.filter(c => c.isoCode === form.countryCode).map(c => ({ value: c.isoCode, label: `${c.flag ? `${c.flag} ` : ''}${c.name}` }))[0] || null}
                    onChange={handleCountryChange}
                    styles={customSelectStyles(errors.countryCode)}
                    placeholder="Search Country…"
                    isDisabled={true}
                    className="text-sm"
                  />
                </div>
                {errors.countryCode && <p className="mt-1 text-xs text-red-500">{errors.countryCode}</p>}
              </div>

              {/* ── State / Province Dropdown ── */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">State / Province *</label>
                <div className="relative">
                  <Icon icon="mdi:map-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base z-10 pointer-events-none" />
                  <Select
                    options={stateList.map(s => ({ value: s.isoCode, label: s.name }))}
                    value={stateList.filter(s => s.isoCode === form.stateCode).map(s => ({ value: s.isoCode, label: s.name }))[0] || null}
                    onChange={handleStateChange}
                    styles={customSelectStyles(errors.stateCode)}
                    placeholder={form.countryCode ? 'Search State…' : 'Select Country first'}
                    isDisabled={!form.countryCode}
                    isClearable
                    className="text-sm"
                  />
                </div>
                {errors.stateCode && <p className="mt-1 text-xs text-red-500">{errors.stateCode}</p>}
              </div>

              {/* ── City Dropdown ── */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">District (İlçe) *</label>
                <div className="relative">
                  <Icon icon="mdi:city-variant-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base z-10 pointer-events-none" />
                  {districtNames.length > 0 ? (
                    <Select
                      options={districtNames.map(name => ({ value: name, label: name }))}
                      value={districtNames.includes(form.city) ? { value: form.city, label: form.city } : null}
                      onChange={handleCityChange}
                      styles={customSelectStyles(errors.city)}
                      placeholder="Search district…"
                      isClearable
                      className="text-sm"
                    />
                  ) : (
                    // Fallback to text input if no cities in database for this state
                    <input
                      type="text" name="city" value={form.city}
                      onChange={e => { setForm(f => ({ ...f, city: e.target.value })); setErrors(p => ({ ...p, city: '' })); }}
                      placeholder={form.stateCode ? 'Enter city name…' : 'Select State first'}
                      disabled={!form.stateCode}
                      className={`w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none transition-colors ${!form.stateCode ? 'cursor-not-allowed bg-gray-50 text-gray-400' : errors.city ? 'border-red-400' : 'border-gray-200 focus:border-primary-400'
                        }`}
                    />
                  )}
                </div>
                {errors.city && <p className="mt-1 text-xs text-red-500">{errors.city}</p>}
              </div>

              {/* Postal Code — optional */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Postal Code <span className="text-gray-400 font-normal">(optional)</span></label>
                <div className="relative">
                  <Icon icon="mdi:mailbox-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                  <input type="text" name="postalCode" value={form.postalCode} onChange={(e) => setForm(f => ({ ...f, postalCode: e.target.value.replace(/\D/g, '').slice(0, 5) }))} inputMode="numeric" maxLength={5} placeholder="34000"
                    className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary-400 transition-colors" />
                </div>
              </div>

            </div>
          </div>

          {/* ── Payment Method ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-base font-extrabold text-gray-800 mb-5 flex items-center gap-2">
              <Icon icon="mdi:credit-card-outline" className="text-primary-500 text-xl" />
              Select Payment Method
            </h2>

            <button
              onClick={() => setPaymentMethod('card')}
              className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl border-2 transition-all text-left ${paymentMethod === 'card' ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${paymentMethod === 'card' ? 'border-primary-500' : 'border-gray-300'}`}>
                {paymentMethod === 'card' && <div className="w-2.5 h-2.5 rounded-full bg-primary-500" />}
              </div>
              <Icon icon="mdi:credit-card-plus-outline" className={`text-xl transition-colors ${paymentMethod === 'card' ? 'text-primary-500' : 'text-gray-400'}`} />
              <span className={`font-semibold text-sm transition-colors ${paymentMethod === 'card' ? 'text-primary-600' : 'text-gray-600'}`}>
                Add Credit / Debit Card
              </span>
              <div className="flex gap-1.5 ml-auto">
                <Icon icon="logos:visa" className="text-2xl" />
                <Icon icon="logos:mastercard" className="text-2xl" />
                <Icon icon="logos:paypal" className="text-xl" />
              </div>
            </button>

            {/* Card Form */}
            {paymentMethod === 'card' && (
              <div className="mt-4 p-5 bg-gray-50 rounded-xl border border-gray-100 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Card Holder Name *</label>
                  <div className="relative">
                    <Icon icon="mdi:account-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                    <input type="text" name="cardHolder" value={form.cardHolder} onChange={handleForm} placeholder="Ex: John Doe"
                      className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-primary-400 transition-colors" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Card Number *</label>
                  <div className="relative">
                    <Icon icon="mdi:credit-card-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                    <input type="text" name="cardNumber" value={form.cardNumber} onChange={handleForm} placeholder="4760 6271 6358 047"
                      className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-primary-400 transition-colors tracking-wider" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Expiry Date *</label>
                    <div className="relative">
                      <Icon icon="mdi:calendar-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                      <input type="text" name="expiry" value={form.expiry} onChange={handleForm} placeholder="03/26"
                        className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-primary-400 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">CVV *</label>
                    <div className="relative">
                      <Icon icon="mdi:lock-outline" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
                      <input type="password" name="cvv" value={form.cvv} onChange={handleForm} placeholder="•••" maxLength={3}
                        className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-primary-400 transition-colors" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Place Order Button */}
          <button onClick={handlePlaceOrder} disabled={submitting}
            className="w-full bg-gray-900 hover:bg-gray-800 active:scale-95 text-white font-bold py-4 rounded-2xl transition-all text-sm flex items-center justify-center gap-2 shadow-xl disabled:opacity-50">
            {submitting ? <Icon icon="mdi:loading" className="animate-spin text-lg" /> : <Icon icon="mdi:shield-check-outline" className="text-green-400 text-lg" />}
            {submitting ? 'Processing…' : 'Place Order Securely'}
          </button>
        </div>

        {/* ── RIGHT: Order Summary ── */}
        <div className="w-full lg:w-80 flex-shrink-0">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sticky top-6">
            <h3 className="text-base font-extrabold text-gray-800 mb-5">Order Summary</h3>

            {/* Items list */}
            <div className="space-y-4 mb-5 max-h-[300px] overflow-y-auto pr-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex gap-3 items-center border-b pb-3 last:border-0 last:pb-0">
                  <img
                    src={item.variantDetails?.images?.[0]?.url || item.productDetails?.images?.[0]?.url || 'https://via.placeholder.com/50'}
                    className="w-12 h-12 rounded object-cover border" alt="product"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold line-clamp-1">{item.productDetails?.title || 'Product'}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-bold text-sm">{formatCurrency(item.price * item.quantity)}</p>
                </div>
              ))}
            </div>

            <CheckoutCoupon
              shop={isRefurbished ? 'refurbished' : 'ecommerce'}
              items={items}
              token={token}
              applied={coupon}
              onChange={setCoupon}
            />

            {/* Pricing rows */}
            <div className="space-y-3 mb-5 border-t pt-4">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Items</span>
                <span className="font-semibold text-gray-700">{items.reduce((a, b) => a + b.quantity, 0)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Sub total</span>
                <span className="font-semibold text-gray-700">{formatCurrency(subTotal)}</span>
              </div>
              {coupon && (
                <div className="flex justify-between items-center text-sm text-emerald-600">
                  <span>Coupon {coupon.code}</span>
                  <span className="font-semibold">-{formatCurrency(coupon.discount)}</span>
                </div>
              )}
              {/* Shipping info note */}
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500 flex items-center gap-1.5">
                  <Icon icon="mdi:truck-outline" className="text-base" />
                  Shipping
                </span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Free</span>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-4 mb-5">
              <div className="flex justify-between items-center">
                <span className="font-extrabold text-gray-800">Total</span>
                <span className="font-extrabold text-gray-900 text-lg">{formatCurrency(TOTAL)}</span>
              </div>
              <p className="text-xs text-gray-400 mt-1.5">
                * Shipping costs are handled by the seller after order placement.
              </p>
            </div>
          </div>

          {/* Security badge */}
          <div className="mt-4 bg-white rounded-2xl border border-gray-100 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Icon icon="mdi:shield-lock-outline" className="text-green-500 text-lg" />
              <span className="text-xs font-bold text-gray-700">Secure Checkout</span>
            </div>
            <div className="flex gap-3 flex-wrap">
              {['logos:visa', 'logos:mastercard', 'logos:paypal', 'logos:stripe'].map(icon => (
                <Icon key={icon} icon={icon} className="text-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={(user) => { setForm(f => ({ ...f, email: user.email })); setIsLoginModalOpen(false); }}
      />
    </div>
  );
}