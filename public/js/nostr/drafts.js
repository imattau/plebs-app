/**
 * Video drafts: localStorage first, NIP-78 (kind 30078) as backup.
 *
 * A draft is a plain JSON object; the Nostr copy is keyed by
 * `plebs/video-draft/<id>` so it can be updated or deleted.
 */
import { DRAFTS_STORAGE_KEY, DRAFT_APP_IDENTIFIER, NIP78_APP_DATA_KIND } from '../core/config.js';
import { currentUser } from '../core/state.js';
import { publishEvent, queryEvents } from './client.js';
import { signEvent } from './signer.js';

export async function saveDraft(draftData, saveToNostr = false) {
    const drafts = getDrafts();
    const draftId = draftData.id || `draft-${Date.now()}`;

    const draft = {
        ...draftData,
        id: draftId,
        updatedAt: Date.now()
    };

    drafts[draftId] = draft;
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));

    // Save to Nostr if user is logged in and saveToNostr is enabled
    if (saveToNostr && currentUser) {
        try {
            await saveDraftToNostr(draft);
        } catch (e) {
            console.error('Failed to save draft to Nostr:', e);
            // Don't fail - local save succeeded
        }
    }

    return draftId;
}

export async function saveDraftToNostr(draftData) {
    if (!currentUser) {
        throw new Error('Not logged in');
    }

    const dTag = `${DRAFT_APP_IDENTIFIER}/${draftData.id}`;

    const event = {
        kind: NIP78_APP_DATA_KIND,
        tags: [
            ['d', dTag],
            ['t', 'video-draft'],
            ['client', 'Plebs']
        ],
        content: JSON.stringify(draftData),
        created_at: Math.floor(Date.now() / 1000)
    };

    const signedEvent = await signEvent(event);
    const published = await publishEvent(signedEvent);

    if (!published) {
        throw new Error('Failed to publish draft to relays');
    }

    return signedEvent.id;
}

export function getDrafts() {
    try {
        const draftsJson = localStorage.getItem(DRAFTS_STORAGE_KEY);
        return draftsJson ? JSON.parse(draftsJson) : {};
    } catch (e) {
        console.error('Failed to load drafts:', e);
        return {};
    }
}

export async function loadDraftsFromNostr() {
    if (!currentUser) return {};

    const filter = {
        kinds: [NIP78_APP_DATA_KIND],
        authors: [currentUser.pubkey],
        '#t': ['video-draft']
    };

    const nostrDrafts = {};

    return new Promise((resolve) => {
        queryEvents(filter, (event) => {
            try {
                const draftData = JSON.parse(event.content);
                const dTag = event.tags.find(t => t[0] === 'd')?.[1] || '';
                const draftId = dTag.replace(`${DRAFT_APP_IDENTIFIER}/`, '');

                if (draftId && draftData) {
                    // Use event timestamp for ordering
                    draftData.updatedAt = event.created_at * 1000;
                    draftData.nostrEventId = event.id;
                    nostrDrafts[draftId] = draftData;
                }
            } catch (e) {
                console.error('Failed to parse draft from Nostr:', e);
            }
        }, () => {
            // Merge with localStorage drafts
            const localDrafts = getDrafts();
            const mergedDrafts = { ...localDrafts };

            for (const [draftId, nostrDraft] of Object.entries(nostrDrafts)) {
                const localDraft = localDrafts[draftId];
                // Use the more recent version
                if (!localDraft || (nostrDraft.updatedAt > localDraft.updatedAt)) {
                    mergedDrafts[draftId] = nostrDraft;
                }
            }

            // Save merged drafts to localStorage
            localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(mergedDrafts));

            resolve(mergedDrafts);
        });
    });
}

export function getDraft(draftId) {
    const drafts = getDrafts();
    return drafts[draftId] || null;
}

export async function deleteDraft(draftId, deleteFromNostr = false) {
    const drafts = getDrafts();
    const draft = drafts[draftId];

    delete drafts[draftId];
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));

    // Delete from Nostr by publishing a deletion event
    if (deleteFromNostr && currentUser && draft?.nostrEventId) {
        try {
            await deleteDraftFromNostr(draftId, draft.nostrEventId);
        } catch (e) {
            console.error('Failed to delete draft from Nostr:', e);
            // Don't fail - local delete succeeded
        }
    }
}

export async function deleteDraftFromNostr(draftId, nostrEventId) {
    if (!currentUser) return;

    const dTag = `${DRAFT_APP_IDENTIFIER}/${draftId}`;

    const deleteEvent = {
        kind: 5,
        tags: [
            ['e', nostrEventId],
            ['a', `${NIP78_APP_DATA_KIND}:${currentUser.pubkey}:${dTag}`]
        ],
        content: 'Draft deleted',
        created_at: Math.floor(Date.now() / 1000)
    };

    const signedEvent = await signEvent(deleteEvent);
    await publishEvent(signedEvent);
}

