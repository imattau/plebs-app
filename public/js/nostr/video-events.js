/**
 * NIP-71 video events: creation, parsing, validation and legacy linking.
 *
 * The addressable kinds (34235/34236) and their legacy counterparts (21/22,
 * 1) are normalised into one video shape. Reactions and edits that arrive on
 * a linked event are merged into the primary one here.
 */
import {
    NIP53_LIVE_EVENT_KIND, NIP71_SHORT_KIND, NIP71_SHORT_KIND_LEGACY,
    NIP71_VIDEO_KIND, NIP71_VIDEO_KIND_LEGACY, NSFW_TOPIC_TAGS,
    NSFW_WARNING_KEYWORDS, PLEBS_VIDEO_TAG, SAFE_WARNING_KEYWORDS,
} from '../core/config.js';
import {
    allEvents, currentUser, videoCoordinateIndex, videoEventLinks, videoLinkIndex,
} from '../core/state.js';
import { escapeHtml } from '../core/utils.js';
import { isVideoShort } from '../media/preview-gif.js';
import { queryEvents } from './client.js';

export function getVideoLinkKeys(event) {
    const keys = [];
    const dTag = event.tags?.find((tag) => tag[0] === 'd')?.[1];
    const nip71DTag = event.tags?.find((tag) => tag[0] === 'nip71-d')?.[1];
    if (dTag) keys.push(`d:${dTag}`);
    if (nip71DTag && nip71DTag !== dTag) keys.push(`d:${nip71DTag}`);
    return keys;
}

export function indexVideoLink(event) {
    if (!event || ![1, NIP71_VIDEO_KIND, NIP71_SHORT_KIND, NIP71_VIDEO_KIND_LEGACY, NIP71_SHORT_KIND_LEGACY].includes(event.kind)) {
        return;
    }

    const dTags = getVideoLinkKeys(event);
    if (dTags.length === 0) return;

    // Addressable events: only index the newest version of a coordinate.
    if (event.kind === NIP71_VIDEO_KIND || event.kind === NIP71_SHORT_KIND) {
        const dTag = dTags[0].slice(2);
        const coordinate = `${event.kind}:${event.pubkey}:${dTag}`;
        const previousId = videoCoordinateIndex.get(coordinate);
        if (previousId && previousId !== event.id) {
            const previous = allEvents.get(previousId);
            if (previous && (previous.created_at || 0) > (event.created_at || 0)) {
                return; // A newer version is already indexed.
            }
            for (const key of getVideoLinkKeys(previous || { tags: [] })) {
                videoLinkIndex.get(`${event.pubkey}:${key}`)?.delete(previousId);
            }
        }
        videoCoordinateIndex.set(coordinate, event.id);
    }

    for (const key of dTags) {
        const mapKey = `${event.pubkey}:${key}`;
        let ids = videoLinkIndex.get(mapKey);
        if (!ids) {
            ids = new Set();
            videoLinkIndex.set(mapKey, ids);
        }
        ids.add(event.id);
    }
}

export function generateVideoDTag() {
    // Create a unique identifier using timestamp and random string
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 10);
    return `video-${timestamp}-${random}`;
}

export function isThumbnailOrientationValid(thumbnailWidth, thumbnailHeight, isShortVideo) {
    const thumbnailIsVertical = thumbnailHeight > thumbnailWidth;
    // For Shorts, thumbnail should be vertical; for regular videos, thumbnail should be horizontal
    return isShortVideo === thumbnailIsVertical;
}

export function createImetaTag(videoData) {
    const parts = [];

    // Primary URL
    if (videoData.url) {
        parts.push(`url ${videoData.url}`);
    }

    // Fallback URLs from successful blossom uploads
    if (videoData.mirrors && videoData.mirrors.length > 0) {
        videoData.mirrors.forEach(mirror => {
            if (mirror.url && mirror.url !== videoData.url) {
                parts.push(`fallback ${mirror.url}`);
            }
        });
    }

    // File hash
    if (videoData.hash) {
        parts.push(`x ${videoData.hash}`);
    }

    // MIME type
    if (videoData.type) {
        parts.push(`m ${videoData.type}`);
    }

    // File size
    if (videoData.size) {
        parts.push(`size ${videoData.size}`);
    }

    // Dimensions
    if (videoData.width && videoData.height) {
        parts.push(`dim ${videoData.width}x${videoData.height}`);
    }

    // Duration (in seconds)
    if (videoData.duration) {
        parts.push(`duration ${Math.floor(videoData.duration)}`);
    }

    // Thumbnail/preview image
    if (videoData.thumbnail) {
        parts.push(`image ${videoData.thumbnail}`);
    }

    // Animated preview GIF for hover effect
    if (videoData.preview) {
        parts.push(`preview ${videoData.preview}`);
    }

    return ['imeta', ...parts];
}

export function createNip71VideoEvent(videoData) {
    // When editing, preserve the original kind to ensure proper replacement
    // Otherwise, calculate kind based on dimensions
    let kind;
    if (videoData.originalKind === NIP71_VIDEO_KIND || videoData.originalKind === NIP71_SHORT_KIND) {
        kind = videoData.originalKind;
    } else {
        const isShort = isVideoShort(videoData.width, videoData.height, videoData.duration);
        kind = isShort ? NIP71_SHORT_KIND : NIP71_VIDEO_KIND;
    }

    // Generate or use existing d-tag for parameterized replaceable event
    const dTag = videoData.dTag || generateVideoDTag();

    const extraTags = Array.isArray(videoData.extraTags) ? videoData.extraTags : [];
    const tags = [
        ['d', dTag],
        ['title', videoData.title],
        createImetaTag(videoData),
        ['t', 'pv69420'], // Keep our app identifier for easy filtering
        ...videoData.tags.map(tag => ['t', tag]),
        ...extraTags,
        ['client', 'Plebs']
    ];

    // Add published_at if this is an edit (use original publish time)
    if (videoData.publishedAt) {
        tags.push(['published_at', videoData.publishedAt.toString()]);
    }

    // Add content warning if NSFW
    if (videoData.isNSFW) {
        tags.push(['content-warning', 'nsfw']);
    }

    // Add thumbnail as separate tag for backwards compatibility
    if (videoData.thumbnail) {
        tags.push(['thumb', videoData.thumbnail]);
    }

    // Add preview GIF as separate tag for hover previews
    if (videoData.preview) {
        tags.push(['preview', videoData.preview]);
    }

    // Add legacy tags for broader compatibility
    if (videoData.hash) {
        tags.push(['x', videoData.hash]);
    }
    if (videoData.url) {
        tags.push(['url', videoData.url]);
    }
    if (videoData.type) {
        tags.push(['m', videoData.type]);
    }
    tags.push(['size', (videoData.size || 0).toString()]);
    tags.push(['duration', Math.floor(videoData.duration || 0).toString()]);

    return {
        kind: kind,
        tags: tags,
        content: videoData.description || '',
        created_at: Math.floor(Date.now() / 1000)
    };
}

export function createKind1VideoEvent(videoData, addressableEventId = null) {
    const extraTags = Array.isArray(videoData.extraTags) ? videoData.extraTags : [];
    const tags = [
        ['title', videoData.title],
        ['t', 'pv69420'],
        ...videoData.tags.map(tag => ['t', tag]),
        ...extraTags,
        ['client', 'Plebs']
    ];

    if (videoData.hash) {
        tags.push(['x', videoData.hash]);
    }
    if (videoData.url) {
        tags.push(['url', videoData.url]);
    }
    if (videoData.type) {
        tags.push(['m', videoData.type]);
    }
    tags.push(['size', (videoData.size || 0).toString()]);
    tags.push(['duration', Math.floor(videoData.duration || 0).toString()]);
    if (videoData.thumbnail) {
        tags.push(['thumb', videoData.thumbnail]);
    }
    if (videoData.preview) {
        tags.push(['preview', videoData.preview]);
    }

    if (videoData.isNSFW) {
        tags.push(['content-warning', 'nsfw']);
    }

    // Link to NIP-71 event if we have a d-tag
    if (videoData.dTag) {
        tags.push(['nip71-d', videoData.dTag]);
    }

    // Build content with video URL above description and plebs link at end
    let content = `${escapeHtml(videoData.title)}\n\n${videoData.url}`;
    if (videoData.description) {
        content += `\n\n${escapeHtml(videoData.description)}`;
    }
    if (addressableEventId) {
        content += `\n\n${window.location.origin}/#/video/${addressableEventId}`;
    }

    return {
        kind: 1,
        tags: tags,
        content: content,
        created_at: Math.floor(Date.now() / 1000)
    };
}

export function createLegacyNip71VideoEvent(videoData) {
    const isShort = isVideoShort(videoData.width, videoData.height, videoData.duration);
    const kind = isShort ? NIP71_SHORT_KIND_LEGACY : NIP71_VIDEO_KIND_LEGACY;

    const extraTags = Array.isArray(videoData.extraTags) ? videoData.extraTags : [];
    const tags = [
        ['d', videoData.dTag || generateVideoDTag()],
        ['title', videoData.title],
        createImetaTag(videoData),
        ['t', 'pv69420'],
        ...videoData.tags.map(tag => ['t', tag]),
        ...extraTags,
        ['client', 'Plebs']
    ];

    // Add published_at if this is an edit
    if (videoData.publishedAt) {
        tags.push(['published_at', videoData.publishedAt.toString()]);
    }

    // Add content warning if NSFW
    if (videoData.isNSFW) {
        tags.push(['content-warning', 'nsfw']);
    }

    // Add thumbnail as separate tag for backwards compatibility
    if (videoData.thumbnail) {
        tags.push(['thumb', videoData.thumbnail]);
    }

    // Add preview GIF as separate tag for hover previews
    if (videoData.preview) {
        tags.push(['preview', videoData.preview]);
    }

    // Add legacy tags for broader compatibility
    if (videoData.hash) {
        tags.push(['x', videoData.hash]);
    }
    if (videoData.url) {
        tags.push(['url', videoData.url]);
    }
    if (videoData.type) {
        tags.push(['m', videoData.type]);
    }
    tags.push(['size', (videoData.size || 0).toString()]);
    tags.push(['duration', Math.floor(videoData.duration || 0).toString()]);

    return {
        kind: kind,
        tags: tags,
        content: videoData.description || '',
        created_at: Math.floor(Date.now() / 1000)
    };
}

export function isNip71VideoKind(kind) {
    return kind === NIP71_VIDEO_KIND || kind === NIP71_VIDEO_KIND_LEGACY;
}

export function isNip71ShortKind(kind) {
    return kind === NIP71_SHORT_KIND || kind === NIP71_SHORT_KIND_LEGACY;
}

export function isNip71Kind(kind) {
    return isNip71VideoKind(kind) || isNip71ShortKind(kind);
}

export function isShortVideoEvent(event) {
    if (!event) return false;
    // NIP-71 short kinds (34236, 22) are shorts
    return isNip71ShortKind(event.kind);
}

export function getVideoKindsForType(preferShorts) {
    if (preferShorts) {
        // Short kinds first
        return [NIP71_SHORT_KIND, NIP71_SHORT_KIND_LEGACY, NIP71_VIDEO_KIND, NIP71_VIDEO_KIND_LEGACY, 1];
    } else {
        // Normal video kinds first
        return [NIP71_VIDEO_KIND, NIP71_VIDEO_KIND_LEGACY, 1, NIP71_SHORT_KIND, NIP71_SHORT_KIND_LEGACY];
    }
}

export function extractPeertubeInfo(tags) {
    if (!tags || !tags.length) {
        return null;
    }

    const info = {
        source: null,
        instance: '',
        videoId: '',
        watchUrl: '',
        author: '',
        nip05: '',
        nostr: '',
        nostrRaw: '',
        nostrPubkey: '',
        allowWebTorrent: false,
        magnet: ''
    };

    for (const tag of tags) {
        const key = tag[0];
        const value = tag[1] || '';

        switch (key) {
            case 'source':
                info.source = value;
                break;
            case 'peertube-instance':
                info.instance = value;
                break;
            case 'peertube-video-id':
                info.videoId = value;
                break;
            case 'peertube-watch':
                info.watchUrl = value;
                break;
            case 'peertube-author':
                info.author = value;
                break;
            case 'peertube-nip05':
                info.nip05 = value;
                break;
            case 'peertube-nostr':
                info.nostr = value;
                break;
            case 'peertube-nostr-raw':
                info.nostrRaw = value;
                break;
            case 'peertube-allow-webtorrent':
                info.allowWebTorrent = value?.toLowerCase() === 'true';
                break;
            case 'peertube-magnet':
                info.magnet = value;
                break;
            case 'p':
                if (!info.nostrPubkey && value) {
                    info.nostrPubkey = value;
                }
                break;
        }
    }

    if (info.source !== 'peertube') {
        return null;
    }

    return {
        source: 'peertube',
        instance: info.instance,
        videoId: info.videoId,
        watchUrl: info.watchUrl,
        author: info.author,
        nip05: info.nip05,
        nostr: info.nostr || info.nostrRaw,
        nostrPubkey: info.nostrPubkey || null,
        allowWebTorrent: info.allowWebTorrent,
        magnet: info.magnet
    };
}

export function parseNip71VideoEvent(event) {
    if (!isNip71Kind(event.kind)) {
        return null;
    }

    const tags = event.tags || [];

    // Accept standard NIP-71 events from any client. Plebs-tagged events are
    // still preferred when ranking, but requiring the tag hid valid videos.
    const isPlebs = tags.some(tag => tag[0] === 't' && tag[1] === PLEBS_VIDEO_TAG);

    const videoData = {
        title: '',
        description: event.content || '',
        hash: '',
        url: '',
        fallbackUrls: [],
        thumbnail: '',
        preview: '',
        duration: 0,
        size: 0,
        type: 'video/mp4',
        width: 0,
        height: 0,
        tags: [],
        author: event.pubkey,
        dTag: '',
        publishedAt: event.created_at,
        isShort: isNip71ShortKind(event.kind),
        kind: event.kind,
        peertube: null,
        isPlebs,
        isNSFW: isVideoNSFW(event)
    };

    for (const tag of tags) {
        switch (tag[0]) {
            case 'd':
                videoData.dTag = tag[1];
                break;
            case 'title':
                videoData.title = tag[1];
                break;
            case 'imeta':
                // Parse imeta tag (NIP-92 format)
                for (let i = 1; i < tag.length; i++) {
                    const part = tag[i];
                    const spaceIndex = part.indexOf(' ');
                    if (spaceIndex === -1) continue;

                    const key = part.substring(0, spaceIndex);
                    const value = part.substring(spaceIndex + 1);

                    switch (key) {
                        case 'url':
                            if (!videoData.url) {
                                videoData.url = value;
                            } else {
                                videoData.fallbackUrls.push(value);
                            }
                            break;
                        case 'fallback':
                            videoData.fallbackUrls.push(value);
                            break;
                        case 'x':
                            videoData.hash = value;
                            break;
                        case 'm':
                            videoData.type = value;
                            break;
                        case 'size':
                            videoData.size = parseInt(value) || 0;
                            break;
                        case 'dim': {
                            const dims = value.split('x');
                            if (dims.length === 2) {
                                videoData.width = parseInt(dims[0]) || 0;
                                videoData.height = parseInt(dims[1]) || 0;
                            }
                            break;
                        }
                        case 'duration':
                            videoData.duration = parseInt(value) || 0;
                            break;
                        case 'image':
                            if (!videoData.thumbnail) {
                                videoData.thumbnail = value;
                            }
                            break;
                        case 'preview':
                            if (!videoData.preview) {
                                videoData.preview = value;
                            }
                            break;
                    }
                }
                break;
            case 'thumb':
                if (!videoData.thumbnail) {
                    videoData.thumbnail = tag[1];
                }
                break;
            case 'preview':
                if (!videoData.preview) {
                    videoData.preview = tag[1];
                }
                break;
            case 'x':
                if (!videoData.hash) {
                    videoData.hash = tag[1];
                }
                break;
            case 'url':
                if (!videoData.url) {
                    videoData.url = tag[1];
                }
                break;
            case 'm':
                if (videoData.type === 'video/mp4') {
                    videoData.type = tag[1];
                }
                break;
            case 'size':
                if (!videoData.size) {
                    videoData.size = parseInt(tag[1]) || 0;
                }
                break;
            case 'duration':
                if (!videoData.duration) {
                    videoData.duration = parseInt(tag[1]) || 0;
                }
                break;
            case 'published_at':
                videoData.publishedAt = parseInt(tag[1]) || event.created_at;
                break;
            case 't':
                if (tag[1] && tag[1] !== 'pv69420') {
                    videoData.tags.push(tag[1]);
                }
                break;
        }
    }

    videoData.peertube = extractPeertubeInfo(tags);

    return videoData.title ? videoData : null;
}

export function parseAnyVideoEvent(event) {
    if (isNip71Kind(event.kind)) {
        return parseNip71VideoEvent(event);
    } else if (event.kind === 1) {
        return parseVideoEvent(event);
    }
    return null;
}

export function isVideoEvent(event) {
    if (isNip71Kind(event.kind)) {
        const tags = event.tags || [];
        return tags.some(tag => tag[0] === 't' && tag[1] === PLEBS_VIDEO_TAG) ||
            tags.some(tag => tag[0] === 'imeta' || tag[0] === 'url' || tag[0] === 'x');
    }
    if (event.kind === 1) {
        return event.tags?.some(tag => tag[0] === 't' && tag[1] === PLEBS_VIDEO_TAG);
    }
    return false;
}

export function hasRenderableMedia(event) {
    if (!event) return false;
    if (event.kind === NIP53_LIVE_EVENT_KIND) return true;
    const tags = event.tags || [];
    return tags.some(tag => tag[0] === 'x' || tag[0] === 'imeta' || tag[0] === 'url');
}

export async function findLinkedVideoEvents(event) {
    const linkedIds = [];
    const dTag = event.tags?.find(t => t[0] === 'd')?.[1] ||
        event.tags?.find(t => t[0] === 'nip71-d')?.[1];

    if (!dTag) return linkedIds;

    // If this is a kind 1 event, look for NIP-71 events with matching d-tag
    if (event.kind === 1) {
        const filter = {
            kinds: [NIP71_VIDEO_KIND, NIP71_SHORT_KIND, NIP71_VIDEO_KIND_LEGACY, NIP71_SHORT_KIND_LEGACY],
            authors: [event.pubkey],
            '#d': [dTag]
        };

        return new Promise(resolve => {
            queryEvents(filter, (linkedEvent) => {
                linkedIds.push(linkedEvent.id);
                allEvents.set(linkedEvent.id, linkedEvent);
                videoEventLinks.set(event.id, linkedEvent.id);
                videoEventLinks.set(linkedEvent.id, event.id);
            }, () => resolve(linkedIds));
        });
    }

    // If this is an addressable NIP-71 event (34235/34236), look for kind 1, legacy kind 21/22, AND historical versions
    if (event.kind === NIP71_VIDEO_KIND || event.kind === NIP71_SHORT_KIND) {
        return new Promise(resolve => {
            // Query ALL video events from this author with pv69420 tag, then filter locally by d-tag
            // This is more reliable than using #d or #nip71-d filters which some relays don't support
            const filter = {
                kinds: [1, NIP71_VIDEO_KIND, NIP71_SHORT_KIND, NIP71_VIDEO_KIND_LEGACY, NIP71_SHORT_KIND_LEGACY],
                authors: [event.pubkey],
                limit: 200
            };

            queryEvents(filter, (linkedEvent) => {
                // Skip self
                if (linkedEvent.id === event.id) return;
                if (linkedIds.includes(linkedEvent.id)) return;

                // Check if this event has matching d-tag or nip71-d tag
                const linkedDTag = linkedEvent.tags?.find(t => t[0] === 'd')?.[1];
                const linkedNip71DTag = linkedEvent.tags?.find(t => t[0] === 'nip71-d')?.[1];

                if (linkedDTag === dTag || linkedNip71DTag === dTag) {
                    linkedIds.push(linkedEvent.id);
                    allEvents.set(linkedEvent.id, linkedEvent);
                    videoEventLinks.set(event.id, linkedEvent.id);
                    videoEventLinks.set(linkedEvent.id, event.id);
                }
            }, () => resolve(linkedIds));
        });
    }

    // If this is a legacy NIP-71 event (21/22), look for kind 1 with matching nip71-d tag
    if (event.kind === NIP71_VIDEO_KIND_LEGACY || event.kind === NIP71_SHORT_KIND_LEGACY) {
        const filter = {
            kinds: [1],
            authors: [event.pubkey],
            '#nip71-d': [dTag]
        };

        return new Promise(resolve => {
            queryEvents(filter, (linkedEvent) => {
                linkedIds.push(linkedEvent.id);
                allEvents.set(linkedEvent.id, linkedEvent);
                videoEventLinks.set(event.id, linkedEvent.id);
                videoEventLinks.set(linkedEvent.id, event.id);
            }, () => resolve(linkedIds));
        });
    }

    return linkedIds;
}

export function shouldSkipLegacyEvent(event) {
    // Addressable events (34235/34236) are always shown
    if (event.kind === NIP71_VIDEO_KIND || event.kind === NIP71_SHORT_KIND) {
        return false;
    }

    // For kind 1 events: skip if they have a nip71-d tag OR if addressable counterpart exists
    if (event.kind === 1) {
        const nip71DTag = event.tags?.find(t => t[0] === 'nip71-d')?.[1];
        if (nip71DTag) {
            // Has nip71-d tag - check if addressable counterpart exists in cache
            for (const [id, cachedEvent] of allEvents) {
                if ((cachedEvent.kind === NIP71_VIDEO_KIND || cachedEvent.kind === NIP71_SHORT_KIND) &&
                    cachedEvent.pubkey === event.pubkey) {
                    const cachedDTag = cachedEvent.tags?.find(t => t[0] === 'd')?.[1];
                    if (cachedDTag === nip71DTag) {
                        return true;
                    }
                }
            }
            // nip71-d tag exists but addressable counterpart not in cache yet
            // Still skip if we know the NIP-71 version exists (indicated by the tag)
            return true;
        }
    }

    // For legacy NIP-71 events (21/22): skip only if we find the addressable counterpart in cache
    if (event.kind === NIP71_VIDEO_KIND_LEGACY || event.kind === NIP71_SHORT_KIND_LEGACY) {
        const dTag = event.tags?.find(t => t[0] === 'd')?.[1];
        if (dTag) {
            // Check if we have an addressable counterpart with the same d-tag
            for (const [id, cachedEvent] of allEvents) {
                if ((cachedEvent.kind === NIP71_VIDEO_KIND || cachedEvent.kind === NIP71_SHORT_KIND) &&
                    cachedEvent.pubkey === event.pubkey) {
                    const cachedDTag = cachedEvent.tags?.find(t => t[0] === 'd')?.[1];
                    if (cachedDTag === dTag) {
                        return true;
                    }
                }
            }
            // Don't skip if addressable counterpart not found - show the legacy event
        }
    }

    // Check via videoEventLinks for events linked to addressable events
    const linkedId = videoEventLinks.get(event.id);
    if (linkedId) {
        const linkedEvent = allEvents.get(linkedId);
        if (linkedEvent && (linkedEvent.kind === NIP71_VIDEO_KIND || linkedEvent.kind === NIP71_SHORT_KIND)) {
            return true;
        }
    }

    return false;
}

export function removeLegacyCounterpart(event, videosArray, renderedIds = null) {
    // Only process addressable events
    if (event.kind !== NIP71_VIDEO_KIND && event.kind !== NIP71_SHORT_KIND) {
        return [];
    }

    const dTag = event.tags?.find(t => t[0] === 'd')?.[1];
    if (!dTag) return [];

    const removedEvents = [];

    // Helper to remove an event at index
    const removeAtIndex = (index) => {
        const legacyEvent = videosArray[index];
        videosArray.splice(index, 1);

        // Remove from rendered IDs set if provided
        if (renderedIds) {
            renderedIds.delete(legacyEvent.id);
        }

        // Remove from DOM if rendered
        const legacyCard = document.getElementById(`video-card-${legacyEvent.id}`);
        if (legacyCard) {
            legacyCard.remove();
        }

        removedEvents.push(legacyEvent);
    };

    // 1. Find and remove legacy NIP-71 counterpart (kind 21/22) with same d-tag
    const legacyKind = event.kind === NIP71_VIDEO_KIND ? NIP71_VIDEO_KIND_LEGACY : NIP71_SHORT_KIND_LEGACY;
    const legacyIndex = videosArray.findIndex(v =>
        v.kind === legacyKind &&
        v.pubkey === event.pubkey &&
        v.tags?.find(t => t[0] === 'd')?.[1] === dTag
    );
    if (legacyIndex !== -1) {
        removeAtIndex(legacyIndex);
    }

    // 2. Find and remove kind 1 counterpart with matching nip71-d tag
    const kind1Index = videosArray.findIndex(v =>
        v.kind === 1 &&
        v.pubkey === event.pubkey &&
        v.tags?.find(t => t[0] === 'nip71-d')?.[1] === dTag
    );
    if (kind1Index !== -1) {
        removeAtIndex(kind1Index);
    }

    return removedEvents;
}

export function getAllLinkedEventIds(eventId) {
    const ids = new Set([eventId]);
    const toProcess = [eventId];

    // Traverse all linked events (BFS). The d-tag index handles the common
    // kind 1 <-> NIP-71 links; videoEventLinks keeps manual links working.
    while (toProcess.length > 0) {
        const currentId = toProcess.shift();
        const event = allEvents.get(currentId);

        if (event) {
            for (const key of getVideoLinkKeys(event)) {
                const indexed = videoLinkIndex.get(`${event.pubkey}:${key}`);
                if (!indexed) continue;
                for (const id of indexed) {
                    if (ids.has(id)) continue;
                    ids.add(id);
                    toProcess.push(id);
                }
            }
        }

        for (const [id, linkedId] of videoEventLinks) {
            if (id === currentId && !ids.has(linkedId)) {
                ids.add(linkedId);
                toProcess.push(linkedId);
            }
            if (linkedId === currentId && !ids.has(id)) {
                ids.add(id);
                toProcess.push(id);
            }
        }
    }

    return Array.from(ids);
}

export function getEditableEventId(eventId) {
    const event = allEvents.get(eventId);
    if (!event) return null;

    // If this is an addressable NIP-71 event (34235/34236), it's directly editable
    if (event.kind === NIP71_VIDEO_KIND || event.kind === NIP71_SHORT_KIND) {
        return eventId;
    }

    // Legacy NIP-71 kinds (21/22) also support editing via delete + republish
    if (event.kind === NIP71_VIDEO_KIND_LEGACY || event.kind === NIP71_SHORT_KIND_LEGACY) {
        return eventId;
    }

    // If this is a kind 1 event, check for a linked NIP-71 event
    if (event.kind === 1) {
        const linkedId = videoEventLinks.get(eventId);
        if (linkedId) {
            const linkedEvent = allEvents.get(linkedId);
            if (linkedEvent && isNip71Kind(linkedEvent.kind)) {
                return linkedId;
            }
        }
    }

    // No editable event found (legacy kind 1 without NIP-71 counterpart)
    return null;
}

export function mergeReactionsForLinkedEvents(primaryEventId, reactionsByEventId) {
    const mergedUserReactions = new Map();

    // Get all linked event IDs
    const allIds = getAllLinkedEventIds(primaryEventId);

    // Merge reactions from all linked events
    for (const eventId of allIds) {
        const reactions = reactionsByEventId.get(eventId);
        if (reactions) {
            for (const [userPubkey, reactionData] of reactions) {
                const existing = mergedUserReactions.get(userPubkey);
                // Keep the most recent reaction from each user
                if (!existing || existing.timestamp < reactionData.timestamp) {
                    mergedUserReactions.set(userPubkey, reactionData);
                }
            }
        }
    }

    return mergedUserReactions;
}

export function getMergedReactionCounts(primaryEventId, reactionsByEventId) {
    const mergedReactions = mergeReactionsForLinkedEvents(primaryEventId, reactionsByEventId);

    let likes = 0;
    let dislikes = 0;
    let userReaction = null;

    for (const [userPubkey, reactionData] of mergedReactions) {
        if (reactionData.reaction === '👍') {
            likes++;
        } else if (reactionData.reaction === '👎') {
            dislikes++;
        }

        // Track current user's reaction
        if (currentUser && userPubkey === currentUser.pubkey) {
            userReaction = reactionData.reaction === '👍' ? 'like' : reactionData.reaction === '👎' ? 'dislike' : null;
        }
    }

    return { likes, dislikes, userReaction };
}

export function getVideoCanonicalDTag(videoEventId) {
    const event = allEvents.get(videoEventId);
    if (!event) return null;

    // Get all linked event IDs for this video
    const allLinkedIds = getAllLinkedEventIds(videoEventId);

    // Get the canonical d-tag for this video (prefer from addressable event)
    let canonicalDTag = null;
    for (const id of allLinkedIds) {
        const linkedEvent = allEvents.get(id);
        if (linkedEvent && (linkedEvent.kind === NIP71_VIDEO_KIND || linkedEvent.kind === NIP71_SHORT_KIND)) {
            canonicalDTag = linkedEvent.tags?.find(t => t[0] === 'd')?.[1];
            if (canonicalDTag) break;
        }
    }

    // Fall back to nip71-d tag or event id
    if (!canonicalDTag) {
        canonicalDTag = event.tags?.find(t => t[0] === 'nip71-d')?.[1] ||
            event.tags?.find(t => t[0] === 'd')?.[1] ||
            videoEventId;
    }

    return canonicalDTag;
}

export function parseVideoEvent(event) {
    if (event.kind !== 1) {
        return null;
    }

    const tags = event.tags || [];

    if (!tags.some(tag => tag[0] === 't' && tag[1] === 'pv69420')) {
        return null;
    }

    const videoData = {
        title: '',
        description: event.content || '',
        hash: '',
        url: '',
        thumbnail: '',
        duration: 0,
        tags: [],
        author: event.pubkey,
        fallbackUrls: [],
        peertube: null,
        isNSFW: isVideoNSFW(event)
    };

    for (const tag of tags) {
        switch (tag[0]) {
            case 'title':
                videoData.title = tag[1];
                break;
            case 'x':
                videoData.hash = tag[1];
                break;
            case 'url':
                videoData.url = tag[1];
                break;
            case 'thumb':
                videoData.thumbnail = tag[1];
                break;
            case 'duration':
                videoData.duration = parseInt(tag[1]);
                break;
            case 't':
                if (tag[1] && tag[1] !== 'pv69420') {
                    videoData.tags.push(tag[1]);
                }
                break;
            case 'fallback':
                if (tag[1]) {
                    videoData.fallbackUrls.push(tag[1]);
                }
                break;
        }
    }

    // If we have a title from the tags, we need to strip it from the description
    if (videoData.title && videoData.description) {
        const parts = videoData.description.split('\n\n');

        if (parts.length > 1) {
            const firstPart = parts[0];

            const cleanFirstPart = firstPart.replace(/^[^\w\s]+\s*/, '').trim();

            if (cleanFirstPart === videoData.title || firstPart.includes(videoData.title)) {
                videoData.description = parts.slice(1).join('\n\n').trim();
            }
        } else {
            const cleanContent = videoData.description.replace(/^[^\w\s]+\s*/, '').trim();
            if (cleanContent.startsWith(videoData.title)) {
                const titleIndex = videoData.description.indexOf(videoData.title);
                const afterTitle = videoData.description.substring(titleIndex + videoData.title.length).trim();
                videoData.description = afterTitle.startsWith('\n') ? afterTitle.substring(1).trim() : afterTitle;
            }
        }
    }

    if (!videoData.title && videoData.description) {
        const lines = videoData.description.split('\n');

        if (lines[0]) {
            videoData.title = lines[0].replace(/^[^\w\s]+\s*/, '').trim();

            if (lines.length > 1) {
                videoData.description = lines.slice(1).join('\n').trim();
                videoData.description = videoData.description.replace(/^\n+/, '');
            } else {
                videoData.description = '';
            }
        }
    }

    // Remove any video URLs from the description
    const videoExtensions = ['mp4', 'mov', 'webm', 'avi', 'mkv', 'flv', 'wmv'];
    const extensionsPattern = videoExtensions.join('|');

    const urlRegex = new RegExp(
        `https?:\\/\\/[^\\s]*([a-f0-9]{64})\\.(${extensionsPattern})(\\?[^\\s]*)?`,
        'gi'
    );

    videoData.description = videoData.description.replace(urlRegex, '').trim();

    // Also remove the exact URL if it matches
    if (videoData.url && videoData.description.includes(videoData.url)) {
        videoData.description = videoData.description.replace(videoData.url, '').trim();
    }

    videoData.peertube = extractPeertubeInfo(tags);

    return videoData.title ? videoData : null;
}

export function tagLooksNsfw(tag) {
    if (!Array.isArray(tag) || !tag[0]) return false;

    const name = String(tag[0]).toLowerCase();
    const value = String(tag[1] || '').trim().toLowerCase();

    if (name === 'content-warning' || name === 'content_warning') {
        // A warning with no reason: we cannot tell, so treat it as adult content
        if (!value) return true;
        if (NSFW_WARNING_KEYWORDS.some(keyword => value.includes(keyword))) return true;
        // Known non-adult warnings (violence, spoilers, ...) stay unblurred
        if (SAFE_WARNING_KEYWORDS.some(keyword => value.includes(keyword))) return false;
        // Unknown reason: be safe rather than sorry
        return true;
    }

    if (name === 't' || name === 'hashtag') {
        return NSFW_TOPIC_TAGS.includes(value);
    }

    return false;
}

export function isVideoNSFW(event) {
    const tags = event?.tags;
    if (!Array.isArray(tags)) return false;
    return tags.some(tagLooksNsfw);
}

