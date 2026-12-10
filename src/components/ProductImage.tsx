import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface ProductImageProps {
  imageId: string | null;
  alt: string;
  className?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  imageId,
  alt,
  className = '',
}) => {
  const { imageUrls, imagesReady } = useStore();
  const [failed, setFailed] = useState(false);

  const src = imageId ? imageUrls[imageId] : undefined;

  if (!imageId || failed || (!src && imagesReady)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3EFE8] text-[#78716C] px-3 text-center ${className}`}
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 mb-1.5 opacity-60" strokeWidth={1.5} />
        <span className="text-xs font-medium leading-tight line-clamp-2 max-w-[14ch]">
          {alt}
        </span>
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className={`animate-pulse bg-[#EFEAE1] ${className}`}
        aria-label={`Loading ${alt}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
