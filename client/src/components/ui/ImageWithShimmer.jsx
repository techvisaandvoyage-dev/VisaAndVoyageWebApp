import { useEffect, useMemo, useState } from 'react';
import { buildImageSrcSet, optimizeImageUrl } from '../../utils/imageOptimize';

const loadedImageCache = new Set();

/**
 * @param {object} props
 * @param {string} props.src
 * @param {string} [props.alt]
 * @param {string} [props.className]
 * @param {boolean} [props.priority] - true for above-the-fold images (hero / first row of cards).
 * @param {number} [props.width] - target rendered width in CSS pixels; used for Unsplash resize + srcSet.
 * @param {number} [props.height] - target rendered height in CSS pixels; used for Unsplash resize.
 * @param {number} [props.quality] - image quality passed to supported CDNs.
 * @param {string} [props.sizes] - <img sizes> hint for responsive selection (defaults to width).
 * @param {boolean} [props.interactiveOverlay] - lets clickable children receive pointer events.
 */
const ImageWithShimmer = ({
  src,
  alt,
  className,
  children,
  interactiveOverlay = false,
  priority = false,
  width = 600,
  height,
  quality = 64,
  sizes,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const optimizedSrc = useMemo(() => optimizeImageUrl(src, { width, height, quality }), [src, width, height, quality]);
  const srcSet = useMemo(() => buildImageSrcSet(src, width, height, quality), [src, width, height, quality]);
  const showFallbackState = !optimizedSrc || error;
  const showContent = loaded || showFallbackState;

  useEffect(() => {
    setLoaded(Boolean(optimizedSrc) && loadedImageCache.has(optimizedSrc));
    setError(false);
  }, [optimizedSrc]);

  useEffect(() => {
    if (!priority || !optimizedSrc || loadedImageCache.has(optimizedSrc)) return undefined;

    const img = new window.Image();
    if (srcSet) {
      img.srcset = srcSet;
      if (sizes || width) img.sizes = sizes || `${width}px`;
    }
    img.decoding = 'async';
    img.src = optimizedSrc;
    img.onload = () => {
      loadedImageCache.add(optimizedSrc);
      setLoaded(true);
    };
    img.onerror = () => {
      setError(true);
      setLoaded(false);
    };

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [optimizedSrc, priority, sizes, srcSet, width]);

  return (
    <div className={`relative overflow-hidden bg-slate-200 ${className}`}>
      {!showContent && (
        <div className="absolute inset-0 z-10 glass-shimmer" />
      )}

      {optimizedSrc && !error && (
        <img
          src={optimizedSrc}
          srcSet={srcSet}
          sizes={sizes || (width ? `${width}px` : undefined)}
          alt={alt || 'Image'}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={(event) => {
            loadedImageCache.add(optimizedSrc);
            if (event.currentTarget.complete) {
              setLoaded(true);
            }
          }}
          onError={() => {
            setError(true);
            setLoaded(false);
          }}
          ref={(node) => {
            if (!node || !optimizedSrc) return;
            if (node.complete && node.naturalWidth > 0) {
              loadedImageCache.add(optimizedSrc);
              setLoaded(true);
            }
          }}
          className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}

      <div className={`absolute inset-0 z-20 ${interactiveOverlay ? 'pointer-events-auto' : 'pointer-events-none'} flex flex-col transition-opacity duration-500 ${showContent ? 'opacity-100' : 'opacity-0'}`}>
        {children}
      </div>
    </div>
  );
};

export default ImageWithShimmer;
