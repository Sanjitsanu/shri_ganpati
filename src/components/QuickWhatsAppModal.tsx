import React, { useState } from 'react';
import { Check, Copy, MessageCircle, Minus, Plus, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { submitCustomerOrderApi } from '../services/adminApi';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  formatINR,
} from '../services/whatsapp';
import { Product } from '../types/catalog';
import { ProductImage } from './ProductImage';

interface QuickWhatsAppModalProps {
  product: Product | null;
  initialQuantity: number;
  onClose: () => void;
}

export const QuickWhatsAppModal: React.FC<QuickWhatsAppModalProps> = ({
  product,
  initialQuantity,
  onClose,
}) => {
  const { customer, updateCustomer, settings } = useStore();
  const [quantity, setQuantity] = useState(initialQuantity);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  if (!product) return null;

  const lineItems = [{ product, quantity }];
  const subtotal = product.price * quantity;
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
  const previewText = buildWhatsAppOrderMessage(
    lineItems,
    customer,
    fullShopTitle
  );

  const handleSendClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isCustomerValid) {
      e.preventDefault();
      setError('Please enter your name and a 10-digit phone number to send your order.');
      return;
    }
    setError('');
    void submitCustomerOrderApi({
      type: 'order',
      customerName: customer.name.trim(),
      customerPhone: customer.phone.trim(),
      note: customer.note.trim(),
      items: [
        {
          name: product.name,
          category: product.category,
          quantity,
          unitPrice: product.price,
        },
      ],
      totalAmount: subtotal,
    });
  };

  const handleCopy = async () => {
    if (!isCustomerValid) {
      setError('Please enter your name and a 10-digit phone number first.');
      return;
    }
    setError('');
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Copy failed. Please use the Send on WhatsApp button.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Direct WhatsApp Order"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-[#FAF8F5] border border-[#E7E0D5] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D5] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            WhatsApp Direct Order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E7E0D5] text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Selected Product Summary */}
          <div className="flex gap-3 p-3 bg-white border border-[#E7E0D5] rounded-xl">
            <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3EFE8] shrink-0">
              <ProductImage
                imageId={product.imageId}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-[#78716C]">{product.category}</p>
              <h3 className="text-sm font-semibold text-[#1C1917] truncate">
                {product.name}
              </h3>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="inline-flex items-center border border-[#E7E0D5] rounded-lg bg-[#FAF8F5]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#E7E0D5]/70 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="px-2.5 text-xs font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#E7E0D5]/70 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <span className="text-sm font-semibold text-[#7C2D12] tabular-nums">
                  {formatINR(product.price)} × {quantity} = {formatINR(subtotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Details */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="quick-name"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Your Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="quick-name"
                type="text"
                value={customer.name}
                onChange={(e) => {
                  setError('');
                  updateCustomer({ ...customer, name: e.target.value });
                }}
                placeholder="Enter your full name"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              />
            </div>

            <div>
              <label
                htmlFor="quick-phone"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Phone Number <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="quick-phone"
                type="tel"
                value={customer.phone}
                onChange={(e) => {
                  setError('');
                  updateCustomer({ ...customer, phone: e.target.value });
                }}
                placeholder="10-digit mobile number"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="quick-note"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Custom Note / Cake Message / Time (Optional)
              </label>
              <input
                id="quick-note"
                type="text"
                value={customer.note}
                onChange={(e) =>
                  updateCustomer({ ...customer, note: e.target.value })
                }
                placeholder="e.g. Eggless, 1 kg, pickup at 5 PM"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              />
            </div>

            {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
          </div>
        </div>

        <div className="px-5 py-4 bg-white border-t border-[#E7E0D5] space-y-2">
          <div className="flex items-center justify-between text-sm font-semibold text-[#1C1917] pb-1">
            <span>Total Amount</span>
            <span className="text-lg text-[#7C2D12] tabular-nums">
              {formatINR(subtotal)}
            </span>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleSendClick}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send Order to {settings.whatsappNumber}</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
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
                <span>Copy Order Message</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
