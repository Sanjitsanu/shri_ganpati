import React, { useState } from 'react';
import { Check, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { formatINR } from '../services/whatsapp';
import { Product } from '../types/catalog';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onAddToCart: (productId: string, quantity: number) => void;
  onWhatsAppOrder: (product: Product, quantity: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  onWhatsAppOrder,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const handleDecrease = () => {
    setQuantity((q) => Math.max(1, q - 1));
  };

  const handleIncrease = () => {
    setQuantity((q) => Math.min(99, q + 1));
  };

  const handleAdd = () => {
    onAddToCart(product.id, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group bg-white border border-[#E7E0D5] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Photo */}
      <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EFE8]">
        <ProductImage
          imageId={product.imageId}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      {/* Product Details */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col">
        <p className="text-[11px] sm:text-xs font-medium text-[#78716C] truncate">
          {product.category}
        </p>

        <h3 className="mt-1 text-sm sm:text-base font-semibold text-[#1C1917] leading-snug line-clamp-2">
          {product.name}
        </h3>

        {product.description ? (
          <p className="mt-1.5 text-xs sm:text-[13px] text-[#57534E] leading-relaxed line-clamp-2">
            {product.description}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-[#A8A29E] italic">
            Freshly prepared in-house
          </p>
        )}

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2">
          <span className="text-base sm:text-lg font-semibold text-[#7C2D12] tabular-nums">
            {formatINR(product.price)}
          </span>
          {quantity > 1 && (
            <span className="text-[11px] text-[#78716C] tabular-nums">
              {formatINR(product.price * quantity)}
            </span>
          )}
        </div>

        {/* Quantity Selector */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border border-[#E7E0D5] rounded-lg px-2 py-1 bg-[#FAF8F5]">
          <span className="text-xs font-medium text-[#57534E] pl-1 hidden sm:inline">
            Qty
          </span>
          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-1">
            <button
              type="button"
              onClick={handleDecrease}
              aria-label={`Decrease quantity of ${product.name}`}
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#1C1917] hover:bg-[#E7E0D5]/70 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-[1.75rem] text-center text-xs sm:text-sm font-semibold text-[#1C1917] tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={handleIncrease}
              aria-label={`Increase quantity of ${product.name}`}
              className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#1C1917] hover:bg-[#E7E0D5]/70 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-2.5 grid grid-cols-1 xl:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleAdd}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              justAdded
                ? 'bg-[#15803D] text-white'
                : 'bg-[#7C2D12] hover:bg-[#9A3412] text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onWhatsAppOrder(product, quantity)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#15803D] text-[#15803D] hover:bg-[#15803D] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>WhatsApp Order</span>
          </button>
        </div>
      </div>
    </article>
  );
};
