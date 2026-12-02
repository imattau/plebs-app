/**
 * In-memory cache for thumbnails and preview images.
 *
 * Fetches once, converts to a blob URL and evicts least-recently-used
 * entries when the byte or entry budget is exceeded.
 */
import { IMAGE_CACHE_MAX_ENTRIES, IMAGE_CACHE_MAX_SIZE } from '../core/config.js';

export const imageAssetCache = new Map();

export let imageCacheTotalSize = 0;

export const corsFailedUrls = new Set();

export function getCachedImageUrl(originalUrl) {
    if (!originalUrl) return null;
    const cached = imageAssetCache.get(originalUrl);
    if (cached) {
        // Update last accessed time for LRU
        cached.lastAccessed = Date.now();
        return cached.blobUrl;
    }
    return null;
}

export async function fetchAndCacheImage(url) {
    if (!url) return null;

    // Check if already cached
    const cached = getCachedImageUrl(url);
    if (cached) return cached;

    // Skip URLs that previously failed due to CORS
    if (corsFailedUrls.has(url)) return null;

    try {
        const response = await fetch(url, { mode: 'cors' });
        if (!response.ok) return null;

        const blob = await response.blob();
        const size = blob.size;

        // Evict old entries if needed before adding new one
        evictImageCacheIfNeeded(size);

        const blobUrl = URL.createObjectURL(blob);
        imageAssetCache.set(url, {
            blobUrl,
            size,
            lastAccessed: Date.now()
        });
        imageCacheTotalSize += size;

        return blobUrl;
    } catch (e) {
        // CORS or network error - mark URL to avoid retrying
        // This allows the image to load via <img> tag which doesn't require CORS
        corsFailedUrls.add(url);
        return null;
    }
}

export function evictImageCacheIfNeeded(incomingSize = 0) {
    // Check if we need to evict based on entry count or size
    while (
        (imageAssetCache.size >= IMAGE_CACHE_MAX_ENTRIES ||
            imageCacheTotalSize + incomingSize > IMAGE_CACHE_MAX_SIZE) &&
        imageAssetCache.size > 0
    ) {
        // Find the least recently accessed entry
        let oldestKey = null;
        let oldestTime = Infinity;

        for (const [key, value] of imageAssetCache) {
            if (value.lastAccessed < oldestTime) {
                oldestTime = value.lastAccessed;
                oldestKey = key;
            }
        }

        if (oldestKey) {
            const entry = imageAssetCache.get(oldestKey);
            if (entry) {
                // Revoke the blob URL to free memory
                URL.revokeObjectURL(entry.blobUrl);
                imageCacheTotalSize -= entry.size;
                imageAssetCache.delete(oldestKey);
            }
        } else {
            break;
        }
    }
}

export function clearImageCache() {
    for (const [, entry] of imageAssetCache) {
        URL.revokeObjectURL(entry.blobUrl);
    }
    imageAssetCache.clear();
    imageCacheTotalSize = 0;
}

export function applyCachedImage(imgElement, originalUrl) {
    const cachedUrl = getCachedImageUrl(originalUrl);
    if (cachedUrl) {
        imgElement.src = cachedUrl;
        return true;
    }
    return false;
}

export async function loadImageWithCache(imgElement, originalUrl, onLoad) {
    if (!originalUrl) return;

    // First check if already cached
    const cachedUrl = getCachedImageUrl(originalUrl);
    if (cachedUrl) {
        imgElement.src = cachedUrl;
        if (onLoad) onLoad();
        return;
    }

    // Try to fetch and cache
    const blobUrl = await fetchAndCacheImage(originalUrl);
    if (blobUrl) {
        imgElement.src = blobUrl;
        if (onLoad) onLoad();
    } else {
        // Fall back to direct URL loading
        imgElement.src = originalUrl;
        imgElement.onload = onLoad;
    }
}

export function isCrossOrigin(url) {
    try {
        const urlObj = new URL(url, window.location.origin);
        return urlObj.origin !== window.location.origin;
    } catch {
        return true; // Assume cross-origin if URL parsing fails
    }
}

export function cacheLoadedImage(imgElement) {
    const originalUrl = imgElement.dataset.originalSrc;
    if (!originalUrl) return;

    // Skip if already cached
    if (imageAssetCache.has(originalUrl)) return;

    // Skip cross-origin URLs - they can't be fetched due to CORS
    // Browser cache will handle them when loaded via <img> tags
    if (isCrossOrigin(originalUrl)) return;

    // Fetch and cache in background (browser should serve from cache)
    fetchAndCacheImage(originalUrl).catch(() => {
        // Silently ignore cache failures
    });
}

