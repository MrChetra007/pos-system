// Product image with a placeholder fallback
// PURPOSE: show the product photo when it exists, otherwise show a placeholder

// 1. Load React helpers and the image URL resolver
import { useState } from 'react';
import { resolveImageUrl } from '../utils/format.js';

// 2. Placeholder shown when a product has no image or the image fails to load
const PLACEHOLDER = '/product-placeholder.svg';

// 3. The product image component
export default function ProductImage({ src, alt = 'Product', className = '' }) {
  // 1. Turn a saved path into a full URL
  const resolved = resolveImageUrl(src);

  // 2. Remount the image when its source changes, resetting its error state.
  return (
    <ResolvedProductImage
      key={resolved}
      src={resolved}
      alt={alt}
      className={className}
    />
  );
}

function ResolvedProductImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false);

  // 3. Render the real image or the placeholder
  return (
    <img
      src={src && !failed ? src : PLACEHOLDER}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
