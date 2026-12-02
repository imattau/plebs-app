/**
 * View and share counting stored as NIP-78 app data.
 *
 * Anonymous viewers get a random id per video; signed-in viewers use an
 * event addressable by their pubkey so counts stay de-duplicated.
 */
import { VIEW_CACHE_TTL, VIEW_EVENT_KIND, VIEW_TRACKING_APP_ID } from '../core/config.js';
import { allEvents, currentUser, pendingViewRequests, videoViewsCache } from '../core/state.js';
import { formatViewCount, viewCountSuffix } from '../core/utils.js';
import { publishEvent, queryEvents } from './client.js';
import { signEvent } from './signer.js';
import { getAllLinkedEventIds, getVideoCanonicalDTag } from './video-events.js';

export function getCachedViewCount(eventId) {
    const cached = videoViewsCache.get(eventId);
    if (!cached) return null;
    if (Date.now() - cached.timestamp > VIEW_CACHE_TTL) {
        videoViewsCache.delete(eventId);
        return null;
    }
    return cached.count;
}

export function setCachedViewCount(eventId, count) {
    videoViewsCache.set(eventId, { count, timestamp: Date.now() });
}

export async function recordVideoView(videoEventId) {
    const event = allEvents.get(videoEventId);
    if (!event) return;

    const canonicalDTag = getVideoCanonicalDTag(videoEventId);
    if (!canonicalDTag) return;

    const now = Date.now();
    const isLoggedIn = currentUser;

    // Create view key for deduplication (different for logged-in vs anonymous)
    const viewKey = isLoggedIn
        ? `view_${canonicalDTag}_${currentUser.pubkey}`
        : `anon_view_${canonicalDTag}`;

    // Check if already viewed recently (within 24 hours)
    const lastView = localStorage.getItem(viewKey);
    if (lastView && (now - parseInt(lastView)) < 24 * 60 * 60 * 1000) {
        return; // Already viewed recently
    }

    // Record view locally to prevent duplicate publishing
    localStorage.setItem(viewKey, now.toString());

    // Build view event
    const viewEvent = {
        kind: VIEW_EVENT_KIND,
        tags: [
            ['d', `${VIEW_TRACKING_APP_ID}/${canonicalDTag}`],
            ['t', 'video-view'],
            ['e', videoEventId],
            ['p', event.pubkey],
            ['client', 'Plebs']
        ],
        content: JSON.stringify({
            viewedAt: Math.floor(now / 1000),
            videoId: videoEventId,
            videoDTag: canonicalDTag
        }),
        created_at: Math.floor(now / 1000)
    };

    try {
        if (isLoggedIn) {
            // Logged-in user: sign with their key
            const signedEvent = await signEvent(viewEvent);
            await publishEvent(signedEvent);
        } else {
            // Anonymous user: generate ephemeral keypair and sign
            const sk = window.NostrTools.generateSecretKey();
            const signedViewEvent = window.NostrTools.finalizeEvent(viewEvent, sk);

            await publishEvent(signedViewEvent);
        }
    } catch (e) {
        console.error('Failed to record view:', e);
    }
}

export async function recordVideoShare(videoEventId) {
    const event = allEvents.get(videoEventId);
    if (!event) return;

    const canonicalDTag = getVideoCanonicalDTag(videoEventId);
    if (!canonicalDTag) return;

    // Only record shares for logged-in users
    if (!currentUser) return;

    const now = Date.now();

    // Create share key for deduplication (once per 24 hours per video per user)
    const shareKey = `share_${canonicalDTag}_${currentUser.pubkey}`;

    // Check if already shared recently (within 24 hours)
    const lastShare = localStorage.getItem(shareKey);
    if (lastShare && (now - parseInt(lastShare)) < 24 * 60 * 60 * 1000) {
        return; // Already shared recently
    }

    // Record share locally to prevent duplicate publishing
    localStorage.setItem(shareKey, now.toString());

    // Build share event
    const shareEvent = {
        kind: VIEW_EVENT_KIND,
        tags: [
            ['d', `${VIEW_TRACKING_APP_ID}/share/${canonicalDTag}`],
            ['t', 'video-share'],
            ['e', videoEventId],
            ['p', event.pubkey],
            ['client', 'Plebs']
        ],
        content: JSON.stringify({
            sharedAt: Math.floor(now / 1000),
            videoId: videoEventId,
            videoDTag: canonicalDTag
        }),
        created_at: Math.floor(now / 1000)
    };

    try {
        const signedEvent = await signEvent(shareEvent);
        await publishEvent(signedEvent);
    } catch (e) {
        console.error('Failed to record share:', e);
    }
}

export async function loadVideoViews(videoEventId) {
    // Check TTL cache first
    const cached = getCachedViewCount(videoEventId);
    if (cached !== null) {
        return cached;
    }

    // Check if there's already an in-flight request for this video
    if (pendingViewRequests.has(videoEventId)) {
        return pendingViewRequests.get(videoEventId);
    }

    // Create the actual fetch promise
    const fetchPromise = (async () => {
        try {
            // Get all linked event IDs
            const allLinkedIds = getAllLinkedEventIds(videoEventId);
            const viewers = new Set(); // Track unique viewers from Nostr

            // Pagination settings
            const PAGE_SIZE = 500; // Request up to 500 at a time
            const MAX_PAGES = 10; // Safety limit to prevent infinite loops
            let until = undefined; // Start from most recent
            let page = 0;
            let hasMore = true;

            while (hasMore && page < MAX_PAGES) {
                const filter = {
                    kinds: [VIEW_EVENT_KIND],
                    '#e': allLinkedIds,
                    '#t': ['video-view'],
                    limit: PAGE_SIZE
                };

                if (until !== undefined) {
                    filter.until = until;
                }

                const pageEvents = await new Promise((resolve) => {
                    const events = [];
                    queryEvents(filter, (event) => {
                        events.push(event);
                        viewers.add(event.pubkey);
                    }, () => {
                        resolve(events);
                    });
                });

                // Check if we got a full page (might be more)
                if (pageEvents.length >= PAGE_SIZE) {
                    // Find oldest timestamp for next page
                    const oldestTimestamp = Math.min(...pageEvents.map(e => e.created_at));
                    until = oldestTimestamp - 1;
                    page++;
                } else {
                    // Got less than a full page, we're done
                    hasMore = false;
                }
            }

            const viewCount = viewers.size;
            // Cache for all linked IDs with TTL
            allLinkedIds.forEach(id => setCachedViewCount(id, viewCount));
            return viewCount;
        } finally {
            // Clean up pending request
            pendingViewRequests.delete(videoEventId);
        }
    })();

    // Store the pending request
    pendingViewRequests.set(videoEventId, fetchPromise);
    return fetchPromise;
}

export async function loadViewsForVideos(videoIds, updateUI = false) {
    const viewCounts = new Map();

    // Check cache and pending requests first
    const uncachedIds = [];
    const pendingPromises = [];

    videoIds.forEach(id => {
        const cached = getCachedViewCount(id);
        if (cached !== null) {
            viewCounts.set(id, cached);
        } else if (pendingViewRequests.has(id)) {
            // Wait for existing in-flight request
            pendingPromises.push(
                pendingViewRequests.get(id).then(count => {
                    viewCounts.set(id, count);
                })
            );
        } else {
            uncachedIds.push(id);
        }
    });

    // Wait for any pending requests to complete first
    if (pendingPromises.length > 0) {
        await Promise.all(pendingPromises);
    }

    if (uncachedIds.length === 0) {
        if (updateUI) updateViewCountsInUI(viewCounts);
        return viewCounts;
    }

    // Expand uncached video IDs to include linked events
    const primaryToLinked = new Map();
    const linkedToPrimary = new Map();
    const allLinkedIds = new Set();

    // Create a shared promise that will resolve with all view counts
    // This allows individual loadVideoViews calls to await this batch operation
    let resolveBatchPromise;
    const batchPromise = new Promise(resolve => {
        resolveBatchPromise = resolve;
    });

    uncachedIds.forEach(id => {
        const linkedIds = getAllLinkedEventIds(id);
        primaryToLinked.set(id, linkedIds);
        linkedIds.forEach(linkedId => {
            linkedToPrimary.set(linkedId, id);
            allLinkedIds.add(linkedId);
        });
        viewCounts.set(id, 0);
        // Register pending request so individual calls wait for this batch
        pendingViewRequests.set(id, batchPromise.then(() => getCachedViewCount(id) || 0));
    });

    const allIdsArray = Array.from(allLinkedIds);

    // Batch fetch views with pagination support
    const BATCH_SIZE = 50; // Video IDs per batch
    const PAGE_SIZE = 500; // Events per page
    const MAX_PAGES = 5; // Max pages per batch
    const batches = [];
    for (let i = 0; i < allIdsArray.length; i += BATCH_SIZE) {
        batches.push(allIdsArray.slice(i, i + BATCH_SIZE));
    }

    const viewersByVideo = new Map();

    try {
        await Promise.all(batches.map(async (batch) => {
            let until = undefined;
            let page = 0;
            let hasMore = true;

            while (hasMore && page < MAX_PAGES) {
                const filter = {
                    kinds: [VIEW_EVENT_KIND],
                    '#e': batch,
                    '#t': ['video-view'],
                    limit: PAGE_SIZE
                };

                if (until !== undefined) {
                    filter.until = until;
                }

                const pageEvents = await new Promise((resolve) => {
                    const events = [];
                    queryEvents(filter, (event) => {
                        events.push(event);
                        const videoId = event.tags.find(t => t[0] === 'e')?.[1];
                        if (videoId && allLinkedIds.has(videoId)) {
                            const primaryId = linkedToPrimary.get(videoId);
                            if (primaryId) {
                                if (!viewersByVideo.has(primaryId)) {
                                    viewersByVideo.set(primaryId, new Set());
                                }
                                viewersByVideo.get(primaryId).add(event.pubkey);
                            }
                        }
                    }, () => resolve(events));
                });

                if (pageEvents.length >= PAGE_SIZE) {
                    const oldestTimestamp = Math.min(...pageEvents.map(e => e.created_at));
                    until = oldestTimestamp - 1;
                    page++;
                } else {
                    hasMore = false;
                }
            }
        }));

        // Convert sets to counts and cache
        uncachedIds.forEach(id => {
            const viewers = viewersByVideo.get(id);
            const count = viewers ? viewers.size : 0;

            viewCounts.set(id, count);
            setCachedViewCount(id, count);

            // Also cache for all linked IDs
            const linkedIds = primaryToLinked.get(id) || [id];
            linkedIds.forEach(linkedId => setCachedViewCount(linkedId, count));
        });
    } catch (error) {
        console.error('Error loading batch views:', error);
        // Cache 0 views on error to prevent retries flooding
        uncachedIds.forEach(id => {
            viewCounts.set(id, 0);
            setCachedViewCount(id, 0);
        });
    } finally {
        // Always resolve batch promise and clean up pending requests
        resolveBatchPromise();
        uncachedIds.forEach(id => pendingViewRequests.delete(id));
    }

    if (updateUI) updateViewCountsInUI(viewCounts);
    return viewCounts;
}

export function updateViewCountsInUI(viewCounts) {
    viewCounts.forEach((count, eventId) => {
        // Update video cards - always show view count, even if 0
        document.querySelectorAll(`.video-views[data-event-id="${eventId}"]`).forEach(el => {
            el.textContent = ` • ${formatViewCount(count)}`;
        });
        // Update video page view count
        const pageViewEl = document.getElementById(`video-views-${eventId}`);
        if (pageViewEl) {
            pageViewEl.textContent = viewCountSuffix(count);
        }
    });
}

