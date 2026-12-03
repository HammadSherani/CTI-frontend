'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import { Link } from '@/i18n/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { fetchWishlist, toggleWishlistItem } from '@/store/wishlist';
import { toggleCart } from '@/store/cart';
import { fetchRefurbishedWishlist, toggleRefurbishedWishlistItem } from '@/store/refurbishedWishlist';
import { addRefurbishedToCart } from '@/store/refurbishedCart';
import { formatCurrency } from '@/helper/currencyFormatter';
import { stopSellerShopping, isSellerAccount, SELLER_SHOP_MESSAGE } from '@/helper/sellerShopping';

// ── Star Rating ──
function StarRating({ rating = 5 }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Icon
          key={i}
          icon={i <= Math.floor(rating) ? 'mdi:star' : i - 0.5 <= rating ? 'mdi:star-half-full' : 'mdi:star-outline'}
          className={`text-sm ${i <= rating ? 'text-yellow-400' : 'text-gray-200'}`}
        />
      ))}
    </div>
  );
}

function EmptyWishlist() {
  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm py-24 px-6">
      <div className="max-w-md mx-auto text-center">
        {/* Icon */}
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-red-50 flex items-center justify-center">
          <Icon
            icon="mdi:heart-off-outline"
            className="text-5xl text-red-400"
          />
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Your Wishlist is Empty
        </h2>

        {/* Description */}
        <p className="text-gray-500 mb-8">
          Looks like you haven't added any products to your wishlist yet.
          Browse our collection and save your favorite items for later.
        </p>

        {/* Action Button */}
        <Link href="/product">
          <button className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-500 hover:bg-primary-600 text-white font-semibold transition-all shadow-lg shadow-primary-100">
            <Icon icon="mdi:shopping-outline" className="text-lg" />
            Explore Products
          </button>
        </Link>
      </div>
    </div>
  );
}
// ── Wishlist Card ──
function WishlistCard({ item, onRemove, onAddToCart }) {
  const [adding, setAdding] = useState(false);

  const product = item.productId || {};
  const variant = item.variantId && typeof item.variantId === 'object' ? item.variantId : {};

  const price = variant.discountPrice || variant.sellingPrice || variant.price || product.summary?.minSalePrice || product.summary?.minPrice || 0;
  const image = variant.images?.[0]?.url || product.images?.[0]?.url || '/assets/placeholder.jpg';
  const title = product.title || "Product";
  const variantText = variant.title || null;

  const handleAdd = async () => {
    setAdding(true);
    await new Promise(r => setTimeout(r, 800));
    onAddToCart(item);
    setAdding(false);
  };

  const productLink = item.itemType === 'refurbished' 
    ? `/refurbish/${product.slug || product._id}` 
    : `/product/${product.slug || product._id}`;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
      {/* Image */}
      <div className="relative aspect-square bg-gray-50 overflow-hidden">
        <img
          src={image}
          alt={title}
          className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300"
        />
        {/* Remove button */}
        <button
          onClick={() => onRemove(item)}
          title="Remove from wishlist"
          className="absolute bottom-3 right-3 w-8 h-8 bg-white border border-gray-100 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-all shadow-sm opacity-0 group-hover:opacity-100"
        >
          <Icon icon="mdi:heart-off-outline" className="text-sm" />
        </button>
      </div>

      {/* Info */}
      <div className="p-4">
        {variantText ? (
          <p className="text-xs text-gray-500 mb-1">{variantText}</p>
        ) : (
          <p className="text-xs text-gray-400 mb-1">{product.category?.title || "Category"}</p>
        )}
        <Link href={productLink}>
          <h3 className="font-bold text-gray-800 text-sm leading-tight hover:text-primary-500 transition-colors line-clamp-2 mb-2">
            {title}
          </h3>
        </Link>

        {/* Rating */}
        <div className="flex items-center gap-1.5 mb-3">
          <StarRating rating={5} />
          <span className="text-xs text-gray-400">(0)</span>
        </div>

        {/* Price */}
        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-base font-extrabold text-primary-600">{formatCurrency(price)}</span>
          {item.itemType === 'refurbished' && (
            <span className="ml-auto text-[10px] uppercase font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">Refurbished</span>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={handleAdd}
            disabled={adding}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all bg-primary-500 hover:bg-primary-600 active:scale-95 text-white shadow-md shadow-primary-100`}
          >
            {adding ? (
              <Icon icon="mdi:loading" className="animate-spin text-sm" />
            ) : (
              <Icon icon="mdi:cart-plus" className="text-sm" />
            )}
            {adding ? 'Adding...' : 'Add to Cart'}
          </button>
          <button
            onClick={() => onRemove(item)}
            className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-all flex-shrink-0"
            title="Remove"
          >
            <Icon icon="mdi:trash-can-outline" className="text-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Wishlist Page ──
export default function WishlistPage() {
  const dispatch = useDispatch();
  const { items: wishlist, loading: ecomLoading } = useSelector((state) => state.wishlist || { items: [], loading: false });
  const { items: refurbishedWishlist, loading: refurbLoading } = useSelector((state) => state.refurbishedWishlist || { items: [], loading: false });
  const loading = ecomLoading || refurbLoading;
  
  const { items: cartItems } = useSelector((state) => state.cart || { items: [] });
  const auth = useSelector((state) => state.auth);
  const { items: refurbishedCartItems } = useSelector((state) => state.refurbishedCart || { items: [] });

  const cartAddedIds = [
    ...cartItems.map(i => i.productId?._id || i.productId),
    ...refurbishedCartItems.map(i => i.productId?._id || i.productId)
  ].filter(Boolean);
  
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    dispatch(fetchWishlist());
    dispatch(fetchRefurbishedWishlist());
  }, [dispatch]);

  if (loading) {
    return <div className="py-20 text-center flex flex-col items-center justify-center min-h-[50vh]"><Icon icon="mdi:loading" className="animate-spin text-4xl text-primary-500 mb-4" /><p className="text-gray-500">Loading your wishlist...</p></div>;
  }

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleRemove = (item) => {
    const product = item.productId;
    if (!product) return;
    if (item.itemType === 'refurbished') {
      dispatch(toggleRefurbishedWishlistItem({ product, variantId: item.variantId }))
        .unwrap()
        .then(() => showNotification('Item removed from wishlist', 'info'))
        .catch(() => showNotification('Failed to remove item', 'error'));
    } else {
      dispatch(toggleWishlistItem({ product, variantId: item.variantId }))
        .unwrap()
        .then(() => showNotification('Item removed from wishlist', 'info'))
        .catch(() => showNotification('Failed to remove item', 'error'));
    }
  };

  const handleAddToCart = (item) => {
    if (stopSellerShopping(auth)) return;
    const product = item.productId;
    if (!product) return;
    const pId = product._id || product;
    if (item.itemType === 'refurbished') {
      dispatch(addRefurbishedToCart({ product: typeof product === 'object' ? product : { _id: pId }, variantId: item.variantId, quantity: 1 }))
        .unwrap()
        .then(() => showNotification('Item added to cart!', 'success'))
        .catch(() => showNotification('Failed to add to cart', 'error'));
    } else {
      dispatch(toggleCart({ product: typeof product === 'object' ? product : { _id: pId }, variantId: item.variantId, quantity: 1 }))
        .unwrap()
        .then(() => showNotification('Item added to cart!', 'success'))
        .catch(() => showNotification('Failed to add to cart', 'error'));
    }
  };

  const handleClearAll = () => {
    showNotification('Wishlist cleared', 'info');
  };

  const mergedWishlist = [
    ...(wishlist || []).map(i => ({ ...i, itemType: 'standard' })),
    ...(refurbishedWishlist || []).map(i => ({ ...i, itemType: 'refurbished' }))
  ];

  const validWishlist = mergedWishlist.filter(
    (item) => item?.productId
  );


  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      {/* ── Notification Toast ── */}
      {notification && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-white text-sm font-semibold transition-all ${notification.type === 'success' ? 'bg-green-500' : 'bg-gray-700'}`}>
          <Icon icon={notification.type === 'success' ? 'mdi:check-circle' : 'mdi:information'} className="text-lg" />
          {notification.msg}
        </div>
      )}

      {/* ── Breadcrumb ── */}
      <nav className="flex items-center gap-2 text-sm text-gray-400 mb-8">
        <Link href="/" className="hover:text-primary-500 transition-colors">Home</Link>
        <Icon icon="mdi:chevron-right" />
        <span className="text-gray-700 font-medium">Wishlist</span>
      </nav>

      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <Icon icon="mdi:heart" className="text-red-500" />
            My Wishlist
            {wishlist.length > 0 && (
              <span className="text-base font-semibold text-gray-400">({wishlist.length} items)</span>
            )}
          </h1>
          <p className="text-sm text-gray-400 mt-1">Items you love, saved for later</p>
        </div>

        {wishlist.length > 0 && (
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={handleClearAll}
              className="flex items-center gap-2 border border-gray-200 text-gray-500 hover:text-red-500 hover:border-red-200 text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
            >
              <Icon icon="mdi:trash-can-outline" className="text-base" />
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* ── Stats Bar ── */}
      {wishlist.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { icon: 'mdi:heart', label: 'Saved Items', value: wishlist.length, color: 'text-red-500', bg: 'bg-red-50' },
            { icon: 'mdi:check-circle', label: 'In Stock', value: wishlist.filter(i => i.inStock).length, color: 'text-green-500', bg: 'bg-green-50' },
            { icon: 'mdi:tag-outline', label: 'On Sale', value: wishlist.filter(i => i.badge === 'Sale').length, color: 'text-orange-500', bg: 'bg-orange-50' },
            { icon: 'mdi:cart-check', label: 'Added to Cart', value: cartAddedIds.length, color: 'text-blue-500', bg: 'bg-blue-50' },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-2xl p-4 flex items-center gap-3`}>
              <Icon icon={s.icon} className={`${s.color} text-2xl`} />
              <div>
                <p className="text-xs text-gray-500 font-medium">{s.label}</p>
                <p className="text-xl font-extrabold text-gray-800">{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Empty State ── */}
      {validWishlist.length === 0 ? (
        <div className="text-center py-32 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Icon icon="mdi:heart-off-outline" className="text-5xl text-red-300" />
          </div>
          <h3 className="text-xl font-extrabold text-gray-700 mb-2">Your wishlist is empty</h3>
          <p className="text-gray-400 text-sm mb-8 max-w-xs mx-auto">
            Save items you love by clicking the heart icon on any product page
          </p>
          <Link href="/product">
            <button className="bg-primary-500 hover:bg-primary-600 text-white font-bold px-8 py-3 rounded-xl transition-colors shadow-lg shadow-primary-100 text-sm flex items-center gap-2 mx-auto">
              <Icon icon="mdi:shopping-outline" className="text-base" />
              Explore Products
            </button>
          </Link>
        </div>
      ) : (
        <>
          {/* ── Grid ── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4">
            {validWishlist.map((item) => (
              <WishlistCard
                key={item._id}
                item={item}
                onRemove={handleRemove}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>


          {/* ── Continue Shopping ── */}
          <div className="mt-10 text-center">
            <Link href="/product">
              <button className="inline-flex items-center gap-2 border border-gray-200 text-gray-600 hover:text-primary-500 hover:border-primary-300 font-semibold px-6 py-3 rounded-xl transition-colors text-sm">
                <Icon icon="mdi:arrow-left" />
                Continue Shopping
              </button>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}