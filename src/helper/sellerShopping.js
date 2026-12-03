import { toast } from 'react-toastify';

// Seller accounts sell; they do not shop (no cart, wishlist or checkout). The server refuses it too.
export const SELLER_SHOP_MESSAGE = "Seller accounts can't use the cart, wishlist or checkout. Please use a customer account to shop.";

export const isSellerAccount = (auth) => (auth?.user?.role || auth?.userType) === 'seller';

/** Shows the message and returns true when a seller tries to shop; the caller then stops. */
export const stopSellerShopping = (auth) => {
  if (!isSellerAccount(auth)) return false;
  toast.error(SELLER_SHOP_MESSAGE, { toastId: 'seller-shopping' });
  return true;
};
