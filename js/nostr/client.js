/**
 * Thin app-level wrappers around the PlebsNostr transport.
 *
 * Relay configuration (read/publish lists and the signer) is installed by
 * the entry point; these helpers only forward calls.
 */
export function queryEvents(filters, onEvent, onComplete, options) {
    return PlebsNostr.queryEvents(filters, onEvent, onComplete, options);
}

export function subscribeEvents(filters, onEvent, options) {
    return PlebsNostr.subscribe(filters, onEvent, options);
}

export let lastPublishResult = null;

export async function publishEvent(event) {
    try {
        lastPublishResult = await PlebsNostr.publish(event);
        if (!lastPublishResult.ok) {
            console.warn('Event was rejected by every relay:', lastPublishResult.failed);
        }
        return lastPublishResult.ok;
    } catch (error) {
        console.error('Failed to publish event:', error);
        lastPublishResult = { ok: false, accepted: [], failed: [] };
        return false;
    }
}

