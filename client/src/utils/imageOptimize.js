/**
 * Rewrite an Unsplash CDN URL with target size, crop, and WebP format params.
 * Other image origins are returned untouched.
 */
export function optimizeImageUrl(url, { width, height, quality = 68 } = {}) {
  if (!url) return url;
  if (!url.includes("images.unsplash.com")) return url;
  try {
    const u = new URL(url);
    if (width) u.searchParams.set("w", String(width));
    if (height) u.searchParams.set("h", String(height));
    u.searchParams.set("q", String(quality));
    u.searchParams.set("auto", "format");
    u.searchParams.set("fit", "crop");
    u.searchParams.set("fm", "webp");
    return u.toString();
  } catch {
    return url;
  }
}

export function buildImageSrcSet(url, width, height, quality = 64, widths) {
  if (!url || !width) return undefined;
  if (!url.includes("images.unsplash.com")) return undefined;
  const targetWidths =
    Array.isArray(widths) && widths.length > 0
      ? widths
      : [width, Math.round(width * 1.5), width * 2];
  return targetWidths
    .map((w) => {
      const h = height ? Math.round((height * w) / width) : undefined;
      return `${optimizeImageUrl(url, { width: w, height: h, quality })} ${w}w`;
    })
    .join(", ");
}
