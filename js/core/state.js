/**
 * Shared mutable state: the signed-in user, synced settings and the caches
 * that several features read and write.
 *
 * Maps and Sets are exported as stable objects and mutated in place. The two
 * reassigned values (currentUser, userSettings) use setters so importers see
 * live bindings without assigning to an import.
 */

export let currentUser = null;

export let allEvents = new Map();

export let profileCache = new Map();

export let reactionsCache = new Map();

export let boostsCache = new Map();

export let videoEventLinks = new Map();

export const videoLinkIndex = new Map();

export const videoCoordinateIndex = new Map();

export const videoViewsCache = new Map();

export const pendingViewRequests = new Map();

export let userSettings = {
    useWotRelays: false,
    useNip65Relays: false,
    usePremiumBlossom: false,
    customBlossomServers: [],
    saveToNostr: true,
    showNSFWWarnings: true,
    showCommunityWarnings: true,
    showFollowsReportWarnings: true,
    enabledFilterPacks: [],
    customKeywordFilter: [],
    // Notification settings
    notifications: {
        reactions: true,
        replies: true,
        zaps: true,
        chatMentions: true,
        newFollowers: true
    }
};

/** Replace the signed-in user (null when logged out). */
export function setCurrentUser(value) {
    currentUser = value;
}

/** Replace the whole settings object (after merge/load/reset). */
export function setUserSettings(value) {
    userSettings = value;
}
