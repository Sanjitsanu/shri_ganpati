import React, { useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { submitCustomerOrderApi } from '../services/adminApi';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  formatINR,
} from '../services/whatsapp';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ open, onClose }) => {
  const {
    cart,
    availableProducts,
    customer,
    settings,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    updateCustomer,
  } = useStore();

  const [validationError, setValidationError] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const lineItems = cart
    .map((item) => {
      const product = availableProducts.find((p) => p.id === item.productId);
      return product ? { product, quantity: item.quantity } : null;
    })
    .filter((x): x is { product: (typeof availableProducts)[number]; quantity: number } => x !== null);

  const grandTotal = lineItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const isCustomerValid =
    customer.name.trim().length >= 2 &&
    customer.phone.replace(/[^\d]/g, '').length >= 10;

  const fullShopTitle = `${settings.shopName} (${settings.shopNameHindi})`;

  const whatsappUrl = buildWhatsAppOrderUrl(
    settings.whatsappNumber,
    lineItems,
    customer,
    fullShopTitle
  );

  const messagePreview = buildWhatsAppOrderMessage(
    lineItems,
    customer,
    fullShopTitle
  );

  const handleCopyMessage = async () => {
    if (!isCustomerValid) {
      setValidationError('Please enter your name and a valid 10-digit phone number.');
      return;
    }
    setValidationError('');
    try {
      await navigator.clipboard.writeText(messagePreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setValidationError('Could not copy automatically. Use the WhatsApp button below.');
    }
  };

  const handleWhatsAppClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isCustomerValid) {
      e.preventDefault();
      setValidationError(
        'Please enter your name and a valid 10-digit phone number before sending.'
      );
      return;
    }
    setValidationError('');
    void submitCustomerOrderApi({
      type: 'order',
      customerName: customer.name.trim(),
      customerPhone: customer.phone.trim(),
      note: customer.note.trim(),
      items: lineItems.map((i) => ({
        name: i.product.name,
        category: i.product.category,
        quantity: i.quantity,
        unitPrice: i.product.price,
      })),
      totalAmount: grandTotal,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Order Bag"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-[#FAF8F5] h-full flex flex-col border-l border-[#E7E0D5] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D5] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#7C2D12]" />
            <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
              Order Bag
            </h2>
            <span className="text-xs font-medium text-[#78716C] tabular-nums">
              ({lineItems.reduce((s, i) => s + i.quantity, 0)} items)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order bag"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E7E0D5] text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {lineItems.length === 0 ? (
            <div className="py-16 text-center px-4">
              <ShoppingBag
                className="w-10 h-10 mx-auto text-[#A8A29E] mb-3"
                strokeWidth={1.25}
              />
              <h3 className="text-base font-semibold text-[#1C1917]">
                Your order bag is empty
              </h3>
              <p className="mt-1 text-sm text-[#57534E]">
                Add cakes, sweets, chocolates, or celebration items from the catalog to build your WhatsApp order.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {lineItems.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex gap-3 p-3 bg-white border border-[#E7E0D5] rounded-xl"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F3EFE8] shrink-0">
                      <ProductImage
                        imageId={product.imageId}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#1C1917] truncate">
                          {product.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="text-[#78716C] hover:text-[#DC2626] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#78716C] tabular-nums">
                        {formatINR(product.price)} each
                      </p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-[#E7E0D5] rounded-lg bg-[#FAF8F5]">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(product.id, quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#E7E0D5]/70 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(product.id, quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#E7E0D5]/70 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-[#7C2D12] tabular-nums">
                          {formatINR(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-medium text-[#78716C] hover:text-[#DC2626] underline underline-offset-2 cursor-pointer"
                >
                  Clear all items
                </button>
              </div>

              {/* Customer Details for Dynamic WhatsApp Order */}
              <div className="pt-3 border-t border-[#E7E0D5] space-y-3">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Customer Details for WhatsApp Order
                </h3>

                <div>
                  <label
                    htmlFor="cart-customer-name"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Full Name <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="cart-customer-name"
                    type="text"
                    value={customer.name}
                    onChange={(e) => {
                      setValidationError('');
                      updateCustomer({ ...customer, name: e.target.value });
                    }}
                    placeholder="Enter your name"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cart-customer-phone"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Phone Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="cart-customer-phone"
                    type="tel"
                    value={customer.phone}
                    onChange={(e) => {
                      setValidationError('');
                      updateCustomer({ ...customer, phone: e.target.value });
                    }}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12] tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cart-customer-note"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Cake Message / Pickup or Delivery Note (Optional)
                  </label>
                  <textarea
                    id="cart-customer-note"
                    rows={2}
                    value={customer.note}
                    onChange={(e) =>
                      updateCustomer({ ...customer, note: e.target.value })
                    }
                    placeholder="e.g. Happy Birthday Ananya · Pickup at 6 PM"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>

                {validationError && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    {validationError}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Totals & WhatsApp Checkout */}
        {lineItems.length > 0 && (
          <div className="px-5 py-4 bg-white border-t border-[#E7E0D5] space-y-3">
            <div className="flex items-center justify-between text-base font-semibold text-[#1C1917]">
              <span>Total Amount</span>
              <span className="text-lg text-[#7C2D12] tabular-nums">
                {formatINR(grandTotal)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsAppClick}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Order on WhatsApp ({settings.whatsappNumber})</span>
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E7E0D5] text-[#57534E] hover:bg-[#F3EFE8] text-xs font-medium transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Order Message Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Formatted Order Message</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
