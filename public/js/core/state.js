/**
 * Shared mutable state: the signed-in user, synced settings and the caches
 * that several features read and write.
 *
 * Maps and Sets are exported as stable objects and mutated in place. The two
 * reassigned values (currentUser, userSettings) use setters so importers see
 * live bindings without assigning to an import.
 */

export let currentUser = null;

export let currentView = 'home';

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

export let mutedUsersCache = new Set();

export let muteListLoaded = false;

export let sessionUnhiddenMutedUsers = new Set();

export let userFollowsCache = new Set();

export let userFollowsLoaded = false;

export let reportsCache = {
    eventReports: new Map(),
    pubkeyReports: new Map(),
    loadedEvents: new Set(),
    loadedPubkeys: new Set()
};

export let adminBlocklist = {
    events: new Set(),    // Blocked event IDs (videos)
    pubkeys: new Set()    // Blocked user pubkeys
};

export let adminBlocklistLoaded = false;

/** Set muteListLoaded. */
export function setMuteListLoaded(value) {
    muteListLoaded = value;
}

/** Set userFollowsLoaded. */
export function setUserFollowsLoaded(value) {
    userFollowsLoaded = value;
}

/** Set adminBlocklistLoaded. */
export function setAdminBlocklistLoaded(value) {
    adminBlocklistLoaded = value;
}

/** Replace the current route id (home, liked, profile-<pubkey>, ...). */
export function setCurrentView(value) {
    currentView = value;
}

/** Replace the signed-in user (null when logged out). */
export function setCurrentUser(value) {
    currentUser = value;
}

/** Replace the whole settings object (after merge/load/reset). */
export function setUserSettings(value) {
    userSettings = value;
}
