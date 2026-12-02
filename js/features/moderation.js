/**
 * Moderation state used across feeds, comments, chat and notifications.
 *
 * This starts as the display-side mute checks; the rest of the mute and
 * report flows will join it as they move out of app.js.
 */
import { currentUser, muteListLoaded, mutedUsersCache, sessionUnhiddenMutedUsers } from '../core/state.js';

export function isUserMuted(pubkey) {
    if (!currentUser || !muteListLoaded) return false;
    return mutedUsersCache.has(pubkey);
}

export function shouldShowMutedContent(pubkey) {
    return sessionUnhiddenMutedUsers.has(pubkey);
}

export function unhideMutedUser(pubkey) {
    sessionUnhiddenMutedUsers.add(pubkey);
}
