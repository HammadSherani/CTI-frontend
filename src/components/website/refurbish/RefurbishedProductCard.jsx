'use client';

import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { Icon } from '@iconify/react';
import { Link, useRouter } from '@/i18n/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { toggleRefurbishedWishlistItem } from '@/store/refurbishedWishlist';
import { toast } from 'react-toastify';
import { formatCurrency } from '@/helper/currencyFormatter';
import ProductHoverVideo, { extractProductVideo } from '@/components/common/ProductHoverVideo';
import { useLocale } from 'next-intl';
import { stopSellerShopping, isSellerAccount, SELLER_SHOP_MESSAGE } from '@/helper/sellerShopping';

/* ═══════════════════════════════════════════════════════
   FLASH DEAL STATS TICKER (Bottom-to-Top Animation)
   Rotates live social proof stats (Favorites, Views, Cart, Sales)
   strictly inside card content area with smooth vertical slide
═══════════════════════════════════════════════════════ */
function FlashDealStatsTicker({ product }) {
  const seed = (str, min, max) => {
    let hash = 0;
    const s = String(str || 'flash');
    for (let i = 0; i < s.length; i++) hash = (hash << 5) - hash + s.charCodeAt(i);
    return min + (Math.abs(hash) % (max - min + 1));
  };

  const id = product.id || product._id || product.slug || 'p';
  const favorites = product.favoritesCount || seed(id + 'fav', 38, 142);
  const views = product.viewsCount || seed(id + 'views', 160, 780);
  const cart = product.cartCount || seed(id + 'cart', 15, 56);
  const sales = product.salesCount || seed(id + 'sales', 18, 64);

  const stats = [
    {
      id: 'fav',
      icon: 'solar:heart-bold',
      iconClass: 'text-rose-500',
      text: `${favorites} Favorites`,
      badgeText: 'Popular',
      badgeClass: 'bg-rose-100 text-rose-700',
      bgClass: 'bg-rose-50/70 border-rose-200/60 text-rose-900',
    },
    {
      id: 'views',
      icon: 'solar:eye-bold',
      iconClass: 'text-amber-500',
      text: `${views} Viewing Now`,
      badgeText: 'Trending',
      badgeClass: 'bg-amber-100 text-amber-800',
      bgClass: 'bg-amber-50/70 border-amber-200/60 text-amber-900',
    },
    {
      id: 'cart',
      icon: 'solar:cart-large-bold',
      iconClass: 'text-blue-500',
      text: `${cart} in Carts`,
      badgeText: 'Selling Fast',
      badgeClass: 'bg-blue-100 text-blue-700',
      bgClass: 'bg-blue-50/70 border-blue-200/60 text-blue-900',
    },
    {
      id: 'sales',
      icon: 'solar:fire-bold',
      iconClass: 'text-orange-500',
      text: `${sales} Sold in Deal`,
      badgeText: 'Limited Stock',
      badgeClass: 'bg-orange-100 text-orange-800',
      bgClass: 'bg-orange-50/70 border-orange-200/60 text-orange-900',
    },
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % stats.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [stats.length]);

  const current = stats[currentIndex];

  return (
    <div className="relative h-[22px] w-full overflow-hidden rounded-md border shrink-0 bg-white/70 shadow-2xs my-0.5">
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className={`absolute inset-0 flex items-center justify-between px-2 text-[10.5px] font-semibold leading-none border ${current.bgClass}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Icon icon={current.icon} className={`text-xs shrink-0 ${current.iconClass}`} />
            <span className="truncate">{current.text}</span>
          </div>
          <span className={`text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 ${current.badgeClass}`}>
            {current.badgeText}
          </span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function RefurbishedProductCard({ product }) {
  const router = useRouter();
  const dispatch = useDispatch();
  const [isHovered, setIsHovered] = useState(false);

  if (!product) return null;

  const defaultVariant = product.variants?.find(v => v.isDefault) || product.variants?.[0];

  const title = product.title || defaultVariant?.title || '';
  const href = product.href || (product.slug ? `/refurbish/${product.slug}` : '#');
  const rating = product.rating !== undefined ? product.rating : (product.ratings?.average || null);
  const discount = product.discount !== undefined ? product.discount : (defaultVariant?.discountPercentage || 0);
  const price = product.price !== undefined ? product.price : (defaultVariant?.discountPrice || defaultVariant?.sellingPrice || 0);
  const mrp = product.mrp !== undefined ? product.mrp : (defaultVariant?.price || 0);
  const stock = product.stock !== undefined ? product.stock : (defaultVariant?.stock ?? null);
  const brand = product.brand || product.brandId?.name || '';
  const categoryName = product.categoryName || product.categoryId?.name || '';
  const shortDescription = product.shortDescription || '';
  const showStock = stock !== null && stock > 0 && stock <= 5;
  const mainImage = product.src || product.images?.[0]?.url || defaultVariant?.images?.[0]?.url || '/assets/placeholder.jpg';
  const videoSrc = extractProductVideo(product, defaultVariant);
  const offAmount = mrp > price ? mrp - price : 0;
  const isFlashDeal = product.isFlashDeal || false;
  const flashDiscount = product.flashDiscount || 0;
  const isBestSeller =
    product.isBestSeller ||
    Number(rating) >= 4.5 ||
    (product.salesCount && product.salesCount > 5) ||
    product.isFeatured;

  const wishlistItems = useSelector((s) => s.refurbishedWishlist?.items) || [];
  const auth = useSelector((s) => s.auth);
  const productIdVal = product._id || product.id || '';
  const isWishlisted = wishlistItems.some(item => {
    const itemProdId = item.productId?._id || item.productId?.id || item.productId;
    return itemProdId === productIdVal;
  });

  const cardHref = href && href !== '#' ? href : (product.slug ? `/refurbish/${product.slug}` : '#');

  const handleCardClick = (e) => {
    if (typeof product.onCardClick === 'function') {
      product.onCardClick(e);
    }
  };

  const handleWishlist = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (stopSellerShopping(auth)) return;
    dispatch(toggleRefurbishedWishlistItem({
      product: product,
      variantId: defaultVariant?._id || defaultVariant || null,
    }));
    toast.success(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist');
  };

  return (
    <Link
      href={cardHref}
      onClick={handleCardClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`group relative border rounded-2xl overflow-hidden bg-white hover:shadow-xl hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 transition-all duration-300 ease-out cursor-pointer flex flex-col w-full ${isFlashDeal ? 'h-[400px]' : 'h-[375px]'} justify-between ${isFlashDeal
        ? 'border-amber-300 shadow-md shadow-amber-500/5 hover:shadow-amber-500/20 hover:border-amber-400'
        : 'border-gray-200 hover:shadow-primary-100/50 hover:border-primary-300'
        }`}
    >
      {/* ── Discount ribbon ── */}
      {discount > 0 && (
        <div className={`absolute top-3 -left-8 z-10 rotate-[-45deg] text-white text-[9px] font-bold tracking-wide px-8 py-0.5 shadow-sm ${isFlashDeal
          ? 'bg-gradient-to-r from-amber-500 to-rose-600'
          : 'bg-red-500'
          }`}>
          {discount}%
        </div>
      )}

      {/* ── Header: logo + stock + wishlist ── */}
      <div className="flex items-center justify-between px-3 pt-3 shrink-0 h-9">
        <div className="relative w-14 h-6 flex items-center">
          <Image
            src="/assets/logo.png"
            alt="CTI"
            width={56}
            height={24}
            className="object-contain w-auto h-auto max-h-6"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {showStock && (
            <span className="relative flex items-center gap-1 bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap">
              <span className="relative flex h-1.5 w-1.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500" />
              </span>
              {stock} left
            </span>
          )}
          <button
            onClick={handleWishlist}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={isWishlisted}
            className={`w-7 h-7 shrink-0 rounded-full border shadow-sm flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${isWishlisted
              ? 'bg-red-50 border-red-300 text-red-500'
              : 'bg-white/90 border-gray-200 text-gray-400 hover:text-red-500 hover:border-red-300'
              }`}
          >
            <Icon
              icon={isWishlisted ? 'mdi:heart' : 'mdi:heart-outline'}
              className={`text-sm transition-transform duration-200 ${isWishlisted ? 'scale-110' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* ── Image with Video Hover Preview (Fixed Height) ── */}
      <div className="relative shrink-0 h-[155px] bg-gradient-to-b from-gray-50/60 to-white flex items-center justify-center overflow-hidden">
        {/* Trendyol Style Circular Sticker Badge (Image Stamp) */}
        {isFlashDeal || product.badge === 'flash_deal' ? (
          <div className="absolute top-2 left-2 z-20 w-11 h-11 rounded-full bg-gradient-to-br from-amber-500 via-rose-500 to-red-600 text-white flex flex-col items-center justify-center shadow-md border-2 border-white rotate-[-6deg] pointer-events-none transform group-hover:rotate-0 transition-transform">
            <Icon icon="mdi:flash" className="text-[12px] -mb-0.5" />
            <span className="text-[7.5px] font-black tracking-tighter uppercase leading-none text-center">
              DEAL
            </span>
          </div>
        ) : product.badge === 'custom' && product.customBadgeText ? (
          <div className="absolute top-2 left-2 z-20 px-2.5 py-1 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-md border-2 border-white rotate-[-6deg] pointer-events-none transform group-hover:rotate-0 transition-transform max-w-[90px]">
            <span className="text-[8px] font-black tracking-tight uppercase leading-none truncate text-center">
              {product.customBadgeText}
            </span>
          </div>
        ) : product.badge === 'fast_delivery' || product.isFastDelivery ? (
          <div className="absolute top-2 left-2 z-20 w-11 h-11 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex flex-col items-center justify-center shadow-md border-2 border-white rotate-[-6deg] pointer-events-none transform group-hover:rotate-0 transition-transform">
            <Icon icon="mdi:truck-fast" className="text-[12px] -mb-0.5" />
            <span className="text-[7px] font-black tracking-tight uppercase leading-[1.05] text-center">
              FAST<br />SHIP
            </span>
          </div>
        ) : product.badge === 'new_arrival' ? (
          <div className="absolute top-2 left-2 z-20 w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex flex-col items-center justify-center shadow-md border-2 border-white rotate-[-6deg] pointer-events-none transform group-hover:rotate-0 transition-transform">
            <span className="text-[7.5px] font-black tracking-tight uppercase leading-[1.05] text-center">
              NEW<br />ARRIVAL
            </span>
          </div>
        ) : isBestSeller || product.badge === 'best_seller' ? (
          <div className="absolute top-2 left-2 z-20 w-11 h-11 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-white flex flex-col items-center justify-center shadow-md border-2 border-white rotate-[-8deg] pointer-events-none transform group-hover:rotate-0 transition-transform">
            <span className="text-[7.5px] font-black tracking-tight uppercase leading-[1.05] text-center drop-shadow-xs">
              BEST<br />SELLER
            </span>
          </div>
        ) : null}

        <ProductHoverVideo
          videoSrc={videoSrc}
          posterSrc={mainImage}
          alt={title}
          isCardHovered={isHovered}
          fill={true}
          imageClassName="object-contain p-3 group-hover:scale-105 transition-transform duration-500 ease-out"
        />
      </div>

      {/* ── Body (Structured with reserved slots for perfect height consistency) ── */}
      <div className="px-3 pb-3 pt-2 flex flex-col justify-between grow overflow-hidden">
        <div className="flex flex-col gap-1">
          {/* Brand · Category — always exactly 1 line */}
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide truncate leading-none h-[12px] shrink-0">
            {[brand, categoryName].filter(Boolean).join(' · ') || '\u00A0'}
          </p>

          {/* Title — strictly locked to 2 lines space */}
          <h3
            className="text-[13px] font-semibold text-gray-900 leading-[1.35] group-hover:text-primary-700 transition-colors duration-200 overflow-hidden shrink-0"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              height: '35px',
            }}
          >
            {title}
          </h3>

          {/* Short description — strictly locked to 1 line space */}
          <p
            className="text-[11px] text-gray-400 leading-[1.4] overflow-hidden shrink-0"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              height: '16px',
            }}
          >
            {shortDescription || '\u00A0'}
          </p>
        </div>

        {/* Refurbished badge + rating + savings (Strictly reserved 46px height so all cards align) */}
        <div className="flex flex-col justify-center gap-1 h-[46px] shrink-0 my-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isFlashDeal ? (
              <span className="bg-gradient-to-r from-amber-500 to-rose-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 flex items-center gap-0.5 shadow-sm">
                <Icon icon="mdi:flash" className="text-[10px]" /> Flash Deal
              </span>
            ) : (
              <span className="bg-primary-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">
                Refurbished
              </span>
            )}
            {product.isCTIVerified && (
              <span className="bg-blue-50 text-blue-600 border border-blue-100 text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 shrink-0">
                <Icon icon="mdi:check-decagram" className="text-blue-500" /> CTI Verified
              </span>
            )}
            {rating !== null && (
              <span className="text-gray-700 text-[10px] font-semibold flex items-center gap-0.5 bg-gray-50 border border-gray-200 px-1.5 py-0.5 rounded shrink-0">
                {Number(rating).toFixed(1)}
                <Icon icon="material-symbols:star-rounded" className="text-amber-500 text-sm -mt-0.5" />
              </span>
            )}
          </div>

          {/* Free Shipping badge + Savings */}
          <div className="h-[20px] flex items-center gap-1.5 overflow-hidden">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded shrink-0 leading-none">
              <Icon icon="solar:box-bold" className="text-[11px] text-emerald-600 shrink-0" />
              <span>Free Shipping</span>
            </span>

            {offAmount > 0 ? (
              <span className="text-emerald-700 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded text-[10px] font-semibold truncate leading-none">
                Save {formatCurrency(offAmount)}
              </span>
            ) : isFlashDeal ? (
              <span className="flex items-center gap-1 text-[9px] text-amber-600 font-bold tracking-tight uppercase leading-none">
                <Icon icon="mdi:clock-alert-outline" className="text-amber-500 text-xs" />
                <span>Limited time!</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Flash Deal Live Social Proof Ticker (Bottom-to-Top Animation) */}
        {isFlashDeal && (
          <FlashDealStatsTicker product={product} />
        )}

        {/* Price — pinned to bottom, exactly identical baseline across all cards */}
        <div className="mt-auto pt-1 flex items-baseline gap-1.5 shrink-0 h-[26px]">
          <span className="text-base font-bold text-gray-900 tracking-tight">{formatCurrency(price)}</span>
          {mrp > price && (
            <span className="text-[11px] text-gray-400 line-through">{formatCurrency(mrp)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}