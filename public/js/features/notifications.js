/**
 * Notifications: mentions, replies, reactions, zaps and new followers.
 *
 * Reads kind-1/7/9735/3 events from followed accounts, filters muted ones,
 * and renders the notification list plus the unread badge.
 */
import { STORAGE_KEYS } from '../core/config.js';
import { allEvents, currentUser, profileCache, userSettings } from '../core/state.js';
import { formatTimestamp } from '../core/utils.js';
import { t } from '../i18n/index.js';
import { queryEvents } from '../nostr/client.js';
import { isUserMuted } from './moderation.js';

export async function loadNotifications() {
    if (!currentUser) {
        if (!await ensureLoggedIn()) {
            return;
        }
    }

    const modal = document.getElementById("notificationsModal");
    const list = document.getElementById("notificationsList");
    list.innerHTML = '<div class="spinner"></div>';
    modal.classList.add("active");

    // Mark notifications as viewed when modal is opened
    markNotificationsViewed();

    try {
        const userVideosFilter = {
            kinds: ALL_VIDEO_KINDS,
            authors: [currentUser.pubkey]
        };

        const userVideos = await fetchEvents(userVideosFilter);
        const videoIds = userVideos.map(e => e.id);

        if (videoIds.length === 0) {
            list.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">${t('empty.noVideosToMonitor')}</p>`;
            return;
        }

        // Fetch reactions
        const reactions = [];
        const reactionFilter = {
            kinds: [7],
            '#e': videoIds
        };

        const reactionAuthors = new Set();

        await new Promise((resolve) => {
            queryEvents(reactionFilter, (reactionEvent) => {
                const videoId = reactionEvent.tags.find(t => t[0] === 'e')?.[1];
                if (
                    videoId &&
                    videoIds.includes(videoId) &&
                    reactionEvent.pubkey !== currentUser.pubkey
                ) {
                    reactions.push(reactionEvent);
                    // Collect reaction authors for validation
                    reactionAuthors.add(reactionEvent.pubkey);
                }
            }, resolve);
        });

        // Validate reaction authors
        const validatedAuthors = new Set();

        if (reactionAuthors.size > 0) {
            const profileFilter = {
                kinds: [0],
                authors: Array.from(reactionAuthors)
            };

            await new Promise((resolve) => {
                queryEvents(profileFilter, async (profileEvent) => {
                    try {
                        const profile = JSON.parse(profileEvent.content);
                        profileCache.set(profileEvent.pubkey, profile);

                        if (profile.nip05) {
                            const isValid = await validateNip05(profile.nip05, profileEvent.pubkey);
                            if (isValid) {
                                validatedAuthors.add(profileEvent.pubkey);
                            }
                        }
                    } catch (e) {
                        console.error('Failed to parse profile:', e);
                    }
                }, resolve);
            });
        }

        // Filter reactions to only include validated authors
        const validReactions = reactions.filter(r => validatedAuthors.has(r.pubkey));

        // Fetch replies
        const replies = [];
        const repliesFilter = {
            kinds: [1],
            '#e': videoIds
        };

        await new Promise((resolve) => {
            queryEvents(repliesFilter, (event) => {
                const videoId = event.tags.find(t => t[0] === 'e')?.[1];
                if (
                    videoId &&
                    videoIds.includes(videoId) &&
                    event.pubkey !== currentUser.pubkey
                ) {
                    replies.push(event);
                }
            }, resolve);
        });

        // Fetch zaps
        const zaps = [];
        const zapsFilter = {
            kinds: [9735], // Zap receipts
            '#e': videoIds
        };

        await new Promise((resolve) => {
            queryEvents(zapsFilter, (zapEvent) => {
                const videoId = zapEvent.tags.find(t => t[0] === 'e')?.[1];
                if (videoId && videoIds.includes(videoId)) {
                    // Extract zapper pubkey from the 'P' tag (uppercase P for zap receipts)
                    const zapperTag = zapEvent.tags.find(t => t[0] === 'P');
                    if (zapperTag && zapperTag[1] !== currentUser.pubkey) {
                        zaps.push(zapEvent);
                    }
                }
            }, resolve);
        });

        // Fetch live chat mentions (kind 1311 messages that mention the current user)
        const chatMentions = [];
        const myProfile = profileCache.get(currentUser.pubkey);
        const myName = myProfile?.name || myProfile?.display_name || '';

        // First, fetch user's live streams to build 'a' tags
        const userStreamsFilter = {
            kinds: [NIP53_LIVE_EVENT_KIND],
            authors: [currentUser.pubkey]
        };
        const userStreams = await fetchEvents(userStreamsFilter);

        // Build 'a' tags for user's streams and map them to event IDs
        const streamATags = [];
        const aTagToEventId = new Map();
        for (const stream of userStreams) {
            const liveData = parseLiveEvent(stream);
            if (liveData && liveData.dTag) {
                const aTagValue = `${NIP53_LIVE_EVENT_KIND}:${stream.pubkey}:${liveData.dTag}`;
                streamATags.push(aTagValue);
                aTagToEventId.set(aTagValue, stream.id);
                allEvents.set(stream.id, stream);
            }
        }

        if (myName && streamATags.length > 0) {
            const chatMentionFilter = {
                kinds: [NIP53_LIVE_CHAT_KIND],
                '#a': streamATags,
                limit: 200,
                since: Math.floor(Date.now() / 1000) - (30 * 24 * 60 * 60) // Last 30 days
            };

            await new Promise((resolve) => {
                queryEvents(chatMentionFilter, (chatEvent) => {
                    // Check if the message mentions the current user
                    if (chatEvent.pubkey !== currentUser.pubkey) {
                        const mentionPattern = new RegExp(`@${myName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
                        if (mentionPattern.test(chatEvent.content)) {
                            // Attach the stream event ID for easy lookup later
                            const aTag = chatEvent.tags?.find(t => t[0] === 'a')?.[1];
                            if (aTag) {
                                chatEvent._streamEventId = aTagToEventId.get(aTag);
                            }
                            chatMentions.push(chatEvent);
                        }
                    }
                }, resolve);
            });
        }

        // Combine and sort all notifications (using filtered reactions)
        const notifications = [...validReactions, ...replies, ...zaps, ...chatMentions].sort((a, b) => b.created_at - a.created_at);

        if (notifications.length === 0) {
            list.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">${t('empty.noRecentActivity')}</p>`;
            return;
        }

        // Fetch profiles for all notification authors (already have profiles for reactions)
        const uniquePubkeys = [...new Set([
            ...notifications.filter(n => n.kind === 1).map(n => n.pubkey), // replies
            ...notifications.filter(n => n.kind === NIP53_LIVE_CHAT_KIND).map(n => n.pubkey), // chat mentions
            ...notifications.filter(n => n.kind === 9735).map(n => {
                const zapperTag = n.tags.find(t => t[0] === 'P');
                return zapperTag ? zapperTag[1] : null;
            }).filter(Boolean)
        ])];

        const profilePromises = uniquePubkeys.map(pubkey => fetchUserProfile(pubkey));
        await Promise.all(profilePromises);

        list.innerHTML = '';

        // Get notification settings
        const notifSettings = userSettings.notifications || {};

        notifications.forEach(event => {
            const isReaction = event.kind === 7;
            const isReply = event.kind === 1;
            const isZap = event.kind === 9735;
            const isChatMention = event.kind === NIP53_LIVE_CHAT_KIND;

            // Skip based on notification settings
            if (isReaction && notifSettings.reactions === false) return;
            if (isReply && notifSettings.replies === false) return;
            if (isZap && notifSettings.zaps === false) return;
            if (isChatMention && notifSettings.chatMentions === false) return;

            // Get the pubkey of the person who triggered the notification
            let notificationPubkey;
            if (isZap) {
                const zapperTag = event.tags.find(t => t[0] === 'P');
                notificationPubkey = zapperTag ? zapperTag[1] : '';
            } else {
                notificationPubkey = event.pubkey;
            }

            // Skip notifications from muted users
            if (isUserMuted(notificationPubkey)) return;

            // For chat mentions, get the stream info from the attached event ID
            let videoId, videoTitle, streamEventId;
            if (isChatMention) {
                // Use the stream event ID we attached during fetch
                streamEventId = event._streamEventId;
                // Try to get the stream title
                const streamEvent = streamEventId ? allEvents.get(streamEventId) : null;
                if (streamEvent) {
                    const liveData = parseLiveEvent(streamEvent);
                    videoTitle = liveData?.title || 'Live Stream';
                } else {
                    videoTitle = 'Live Stream';
                }
            } else {
                const originalVideoId = event.tags.find(t => t[0] === 'e')?.[1];
                const video = userVideos.find(v => v.id === originalVideoId);
                const parsedVideo = video ? parseVideoEvent(video) : null;
                videoTitle = parsedVideo?.title || 'Unknown Video';

                // For legacy kinds (1, 21, 22), find the NIP-71 addressable counterpart
                videoId = originalVideoId;
                if (video && (video.kind === 1 || video.kind === NIP71_VIDEO_KIND_LEGACY || video.kind === NIP71_SHORT_KIND_LEGACY)) {
                    const dTag = video.tags?.find(t => t[0] === 'd')?.[1] ||
                        video.tags?.find(t => t[0] === 'nip71-d')?.[1];
                    if (dTag) {
                        // Find the NIP-71 addressable counterpart with the same d-tag
                        const nip71Video = userVideos.find(v =>
                            (v.kind === NIP71_VIDEO_KIND || v.kind === NIP71_SHORT_KIND) &&
                            v.tags?.find(t => t[0] === 'd')?.[1] === dTag
                        );
                        if (nip71Video) {
                            videoId = nip71Video.id;
                        }
                    }
                }
            }

            const profile = profileCache.get(notificationPubkey) || {};
            const displayName = profile.name || profile.display_name || `User ${notificationPubkey.slice(0, 8)}`;
            const avatarUrl = profile.picture || profile.avatar || '';
            const nip05 = profile.nip05 || '';

            let content;
            if (isZap) {
                // Extract amount from bolt11 tag
                const bolt11Tag = event.tags.find(t => t[0] === 'bolt11');
                const amount = bolt11Tag ? extractAmountFromBolt11(bolt11Tag[1]) : 0;
                content = `Zapped: ${formatSats(amount)} sats ⚡`;
            } else if (isChatMention) {
                content = `Mentioned you: "${event.content.slice(0, 40)}${event.content.length > 40 ? '...' : ''}"`;
            } else {
                content = isReaction
                    ? `Reacted: ${event.content}`
                    : `Replied: "${event.content.slice(0, 40)}${event.content.length > 40 ? '...' : ''}"`;
            }

            const timestamp = formatTimestamp(event.created_at);

            // Determine the link based on notification type
            const linkHref = isChatMention && streamEventId
                ? `#/live/${streamEventId}`
                : `#/video/${videoId}`;

            const item = document.createElement('div');
            item.className = 'notification-item';
            item.innerHTML = `
                <div class="notification-content">
                    <div class="notification-author">
                        ${avatarUrl ? `
                            <div class="notification-avatar">
                                <img src="${avatarUrl}" alt="${displayName}">
                            </div>
                        ` : ''}
                        <div>
                            <div style="font-weight: 500;">${displayName}</div>
                            ${nip05 ? `<div style="font-size: 0.75rem; color: var(--text-secondary);">${nip05}</div>` : ''}
                            <div style="font-size: 0.875rem; color: var(--text-secondary);">${timestamp}</div>
                        </div>
                    </div>
                    <div style="margin-top: 0.25rem; ${isZap ? 'color: #f7931a; font-weight: 500;' : ''}">${content}</div>
                    <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">on "${videoTitle || 'Live Stream'}"</div>
                </div>
                <a href="${linkHref}" onclick="hideNotificationsModal();" class="notification-link">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/>
                    </svg>
                </a>
            `;
            list.appendChild(item);
        });

    } catch (error) {
        console.error("Failed to load notifications:", error);
        list.innerHTML = `<div class="error-message">${t('empty.failedLoadNotifications')}</div>`;
    }
}

export function hideNotificationsModal() {
    document.getElementById("notificationsModal").classList.remove("active");
    // Reset to notifications view when closing
    const settingsPanel = document.getElementById('notificationSettingsPanel');
    const notificationsList = document.getElementById('notificationsList');
    const settingsBtn = document.querySelector('.notification-settings-btn');
    const title = document.getElementById('notificationsModalTitle');
    if (settingsPanel) settingsPanel.style.display = 'none';
    if (notificationsList) notificationsList.style.display = 'flex';
    if (settingsBtn) settingsBtn.classList.remove('active');
    if (title) title.textContent = t('header.notifications');
}

export function toggleNotificationSettings() {
    const settingsPanel = document.getElementById('notificationSettingsPanel');
    const notificationsList = document.getElementById('notificationsList');
    const settingsBtn = document.querySelector('.notification-settings-btn');
    const title = document.getElementById('notificationsModalTitle');

    const showingSettings = settingsPanel.style.display === 'none';

    if (showingSettings) {
        // Show settings
        settingsPanel.style.display = 'block';
        notificationsList.style.display = 'none';
        settingsBtn.classList.add('active');
        title.textContent = t('settings.notificationSettings') || 'Notification Settings';
        // Sync checkboxes with current settings
        syncNotificationSettingsUI();
    } else {
        // Show notifications
        settingsPanel.style.display = 'none';
        notificationsList.style.display = 'flex';
        settingsBtn.classList.remove('active');
        title.textContent = t('header.notifications');
    }
}

export function syncNotificationSettingsUI() {
    const settings = userSettings.notifications || {};
    document.getElementById('notifReactions').checked = settings.reactions !== false;
    document.getElementById('notifReplies').checked = settings.replies !== false;
    document.getElementById('notifZaps').checked = settings.zaps !== false;
    document.getElementById('notifChatMentions').checked = settings.chatMentions !== false;
    document.getElementById('notifNewFollowers').checked = settings.newFollowers !== false;
}

export async function updateNotificationSetting(setting, enabled) {
    // Ensure notifications object exists
    if (!userSettings.notifications) {
        userSettings.notifications = {
            reactions: true,
            replies: true,
            zaps: true,
            chatMentions: true,
            newFollowers: true
        };
    }

    userSettings.notifications[setting] = enabled;

    // Save locally, then to Nostr when sync is enabled
    persistSettingsLocally(userSettings);

    if (currentUser && userSettings.saveToNostr) {
        saveSettingsToNostr().catch(err => console.error('Failed to sync notification settings to Nostr:', err));
    } else {
        setSettingsSyncState(currentUser ? 'disabled' : 'local');
    }
}

export async function checkNotificationsInBackground() {
    if (!currentUser) return;

    try {
        const userVideosFilter = {
            kinds: ALL_VIDEO_KINDS,
            authors: [currentUser.pubkey]
        };

        const userVideos = await fetchEvents(userVideosFilter);
        const videoIds = userVideos.map(e => e.id);

        if (videoIds.length === 0) {
            updateNotificationBadge(0);
            return;
        }

        // Get last viewed time from userSettings (synced via Nostr) or fall back to localStorage
        const lastViewedTime = userSettings?.lastNotificationView || parseInt(localStorage.getItem(STORAGE_KEYS.lastNotificationView) || '0', 10);

        // Get notification settings
        const notifSettings = userSettings.notifications || {};

        // Fetch notification types based on settings
        const fetchPromises = [];
        if (notifSettings.reactions !== false) {
            fetchPromises.push(fetchNotificationEvents({ kinds: [7], '#e': videoIds }, videoIds));
        }
        if (notifSettings.replies !== false) {
            fetchPromises.push(fetchNotificationEvents({ kinds: [1], '#e': videoIds }, videoIds));
        }
        if (notifSettings.zaps !== false) {
            fetchPromises.push(fetchNotificationEvents({ kinds: [9735], '#e': videoIds }, videoIds, true));
        }

        const results = await Promise.all(fetchPromises);

        // Count notifications newer than last viewed time
        const allNotifications = results.flat();
        const unreadCount = allNotifications.filter(n => n.created_at > lastViewedTime).length;

        updateNotificationBadge(unreadCount);
    } catch (error) {
        console.error('Failed to check notifications in background:', error);
    }
}

export async function fetchNotificationEvents(filter, videoIds, isZap = false) {
    const events = [];
    await new Promise((resolve) => {
        queryEvents(filter, (event) => {
            const videoId = event.tags.find(t => t[0] === 'e')?.[1];
            if (videoId && videoIds.includes(videoId)) {
                if (isZap) {
                    const zapperTag = event.tags.find(t => t[0] === 'P');
                    if (zapperTag && zapperTag[1] !== currentUser.pubkey) {
                        events.push(event);
                    }
                } else if (event.pubkey !== currentUser.pubkey) {
                    events.push(event);
                }
            }
        }, resolve);
    });
    return events;
}

export function updateNotificationBadge(count) {
    const badge = document.getElementById('notificationBadge');
    if (!badge) return;

    if (count > 0) {
        badge.textContent = count > 99 ? '99+' : count.toString();
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
}

export function markNotificationsViewed() {
    const timestamp = Math.floor(Date.now() / 1000);
    localStorage.setItem(STORAGE_KEYS.lastNotificationView, timestamp.toString());
    updateNotificationBadge(0);

    // The last-seen marker is per device on purpose: syncing it would clear the
    // badge on another device before the user has seen those notifications.
    if (userSettings) {
        userSettings.lastNotificationView = timestamp;
    }
}

