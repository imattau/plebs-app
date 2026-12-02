/**
 * NIP-13 proof-of-work helpers.
 *
 * Difficulty is counted in leading zero bits; generation mines in short
 * chunks so the UI can stay responsive.
 */
import { MIN_POW_DIFFICULTY } from '../core/config.js';

export function countLeadingZeroBits(hexString) {
    let count = 0;
    for (let i = 0; i < hexString.length; i++) {
        const nibble = parseInt(hexString[i], 16);
        if (nibble === 0) {
            count += 4;
        } else {
            // Count leading zeros in this nibble
            if (nibble < 2) count += 3;
            else if (nibble < 4) count += 2;
            else if (nibble < 8) count += 1;
            break;
        }
    }
    return count;
}

export function validateEventPoW(event, minDifficulty = MIN_POW_DIFFICULTY) {
    if (!event || !event.id) return false;

    // Check for nonce tag (NIP-13 compliance)
    const nonceTag = event.tags?.find(t => t[0] === 'nonce');
    if (!nonceTag) return false;

    // The nonce tag should have: ['nonce', '<random>', '<target_difficulty>']
    const targetDifficulty = parseInt(nonceTag[2], 10);
    if (isNaN(targetDifficulty) || targetDifficulty < minDifficulty) return false;

    // Count actual leading zero bits in the event ID
    const actualDifficulty = countLeadingZeroBits(event.id);

    return actualDifficulty >= minDifficulty;
}

export async function generatePoW(eventTemplate, targetDifficulty = MIN_POW_DIFFICULTY) {
    let nonce = 0;
    const maxIterations = 10000000; // Safety limit

    // Add nonce tag placeholder
    const nonceTagIndex = eventTemplate.tags.findIndex(t => t[0] === 'nonce');
    if (nonceTagIndex >= 0) {
        eventTemplate.tags.splice(nonceTagIndex, 1);
    }

    while (nonce < maxIterations) {
        // Update nonce tag
        const tagsWithNonce = [...eventTemplate.tags, ['nonce', nonce.toString(), targetDifficulty.toString()]];

        // Create event for hashing
        const eventForHash = {
            pubkey: eventTemplate.pubkey,
            created_at: eventTemplate.created_at,
            kind: eventTemplate.kind,
            tags: tagsWithNonce,
            content: eventTemplate.content
        };

        // Serialize and hash (NIP-01 format)
        const serialized = JSON.stringify([
            0,
            eventForHash.pubkey,
            eventForHash.created_at,
            eventForHash.kind,
            eventForHash.tags,
            eventForHash.content
        ]);

        // Hash using Web Crypto API
        const encoder = new TextEncoder();
        const data = encoder.encode(serialized);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

        // Check difficulty
        const difficulty = countLeadingZeroBits(hashHex);
        if (difficulty >= targetDifficulty) {
            eventTemplate.tags = tagsWithNonce;
            return eventTemplate;
        }

        nonce++;

        // Yield to UI every 10000 iterations
        if (nonce % 10000 === 0) {
            await new Promise(resolve => setTimeout(resolve, 0));
        }
    }

    throw new Error('Failed to generate proof of work within iteration limit');
}

