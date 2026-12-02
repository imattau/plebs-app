/**
 * Plebs Nostr transport.
 *
 * Thin app-level wrapper around Team Soapbox's Nostrify (@nostrify/nostrify).
 * The library itself is bundled into vendor/nostrify.js as `window.Nostrify`,
 * so the app stays a plain static site with no runtime build step.
 *
 * Responsibilities:
 *  - one shared NPool with automatic per-relay reconnect/resubscribe
 *  - bounded queries (Nostrify's eoseTimeout + a hard abort timeout)
 *  - deduped, address-resolved results (NSet/EventCollector inside Nostrify)
 *  - structured publish results (per-relay OK handling)
 *  - relay status for the UI
 */
(function (global) {
    'use strict';

    const { NPool, NRelay1 } = global.Nostrify || {};

    // Nostrify uses AbortSignal.any internally; provide a small fallback for
    // browsers that predate it so the app degrades gracefully.
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.any !== 'function') {
        AbortSignal.any = function any(signals) {
            const controller = new AbortController();
            const abort = (event) => controller.abort(event?.target?.reason);
            for (const signal of signals) {
                if (signal.aborted) {
                    controller.abort(signal.reason);
                    break;
                }
                signal.addEventListener('abort', abort, { once: true });
            }
            return controller.signal;
        };
    }

    if (!NPool || !NRelay1) {
        console.error('Nostrify bundle missing: vendor/nostrify.js must load before nostr.js');
        global.PlebsNostr = {
            queryEvents: async (filters, onEvent, onComplete) => {
                if (typeof onComplete === 'function') onComplete([]);
                return [];
            },
            streamEvents: async function* () { },
            subscribe: () => ({ unsubscribe() { } }),
            waitForEvent: async () => null,
            publish: async () => ({ ok: false, accepted: [], failed: [] }),
            configure() { },
            setIngestHook() { },
            applyRelayConfig() { },
            warmUp() { },
            getRelayStatus: () => [],
            getRelayUrls: () => [],
            measureRelayLatency: async () => null,
            isConfigured: () => false,
            close: async () => { },
        };
        return;
    }

    const DEFAULT_EOSE_TIMEOUT = 2500;
    const DEFAULT_QUERY_TIMEOUT = 12000;
    const DEFAULT_PUBLISH_TIMEOUT = 10000;

    let pool = null;
    let providers = {
        readRelays: () => [],
        publishRelays: () => [],
        signEvent: null,
    };
    let ingestHook = null;
    let configured = false;

    const relayStatus = new Map(); // url -> { connected, lastError, latency }

    function getReadRelays() {
        try {
            return [...new Set((providers.readRelays() || []).filter(isRelayUrl))];
        } catch (error) {
            console.error('Failed to resolve read relays:', error);
            return [];
        }
    }

    function getPublishRelays() {
        try {
            return [...new Set((providers.publishRelays() || []).filter(isRelayUrl))];
        } catch (error) {
            console.error('Failed to resolve publish relays:', error);
            return [];
        }
    }

    function isRelayUrl(url) {
        return typeof url === 'string' && /^wss?:\/\//i.test(url);
    }

    function statusFor(url) {
        let status = relayStatus.get(url);
        if (!status) {
            status = { connected: false, lastError: null, latency: null };
            relayStatus.set(url, status);
        }
        return status;
    }

    function relayLog(url, entry) {
        const status = statusFor(url);
        if (!entry || typeof entry !== 'object') return;

        if (entry.ns === 'relay.ws.state') {
            if (entry.state === 'open' || entry.state === 'reconnect') {
                status.connected = true;
                status.lastError = null;
            } else if (entry.state === 'close') {
                status.connected = false;
            }
            return;
        }

        if (entry.ns === 'relay.ws.error' || entry.level === 'error' || entry.level === 'fatal') {
            status.lastError = entry.message || 'relay error';
            status.connected = false;
        } else if (entry.ns === 'relay.ws.retry') {
            status.connected = false;
        }
    }

    async function signNip42(challenge, url) {
        if (typeof providers.signEvent !== 'function') {
            throw new Error('No signer configured for NIP-42 AUTH');
        }

        const event = {
            kind: 22242,
            created_at: Math.floor(Date.now() / 1000),
            tags: [
                ['relay', url],
                ['challenge', challenge],
            ],
            content: '',
        };

        return providers.signEvent(event);
    }

    function createPool() {
        return new NPool({
            open(url) {
                statusFor(url);
                return new NRelay1(url, {
                    idleTimeout: false,
                    log: (entry) => relayLog(url, entry),
                    auth: (challenge) => signNip42(challenge, url),
                });
            },
            reqRouter(filters) {
                const relays = getReadRelays();
                return new Map(relays.map((url) => [url, filters]));
            },
            eventRouter() {
                return getPublishRelays();
            },
            eoseTimeout: DEFAULT_EOSE_TIMEOUT,
        });
    }

    function ensurePool() {
        if (!pool) pool = createPool();
        return pool;
    }

    function ingest(event) {
        if (!event || typeof event !== 'object' || !event.id) return;
        if (ingestHook) {
            try {
                ingestHook(event);
            } catch (error) {
                console.error('Nostr ingest hook failed:', error);
            }
        }
    }

    function normalizeFilters(filters) {
        const list = Array.isArray(filters) ? filters : [filters];
        return list.filter((filter) => filter && typeof filter === 'object');
    }

    function withTimeout(timeout) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.max(1000, timeout));
        return {
            signal: controller.signal,
            clear: () => clearTimeout(timer),
            abort: () => controller.abort(),
        };
    }

    // Replaceable (kind 0/3/10000-19999) and addressable (30000-39999) events
    // are stored per-address: only the newest version may be used.
    function replaceableAddress(event) {
        const kind = event?.kind;
        if (typeof kind !== 'number') return null;

        if (kind === 0 || kind === 3 || (kind >= 10000 && kind < 20000)) {
            return `${kind}:${event.pubkey}`;
        }
        if (kind >= 30000 && kind < 40000) {
            const dTag = Array.isArray(event.tags) ? event.tags.find(tag => tag[0] === 'd') : null;
            return `${kind}:${event.pubkey}:${dTag?.[1] || ''}`;
        }
        return null;
    }

    /**
     * Query relays and return the merged result.
     *
     * Two forms are supported:
     *   queryEvents(filters, { timeout, relays })
     *   queryEvents(filters, onEvent, onComplete, { timeout, relays })
     *
     * The callback form is progressive: onEvent fires as each relay delivers,
     * so lists can paint before the slowest relay answers. The promise resolves
     * with the full deduped set once every relay is done (EOSE) or the query
     * times out.
     */
    async function queryEvents(filters, onEvent, onComplete, options) {
        let eventCallback = null;
        let completeCallback = null;
        let opts = options || {};

        if (typeof onEvent === 'function') {
            eventCallback = onEvent;
            if (typeof onComplete === 'function') completeCallback = onComplete;
        } else if (onEvent && typeof onEvent === 'object') {
            opts = onEvent;
        }

        const list = normalizeFilters(filters);
        if (list.length === 0) {
            if (completeCallback) completeCallback([]);
            return [];
        }

        const timeout = opts.timeout ?? DEFAULT_QUERY_TIMEOUT;
        const deadline = withTimeout(timeout);
        const events = [];
        const seen = new Set();
        const newestByAddress = new Map();
        const pending = [];

        try {
            // req() streams per relay instead of waiting for the whole pool
            for await (const message of ensurePool().req(list, {
                signal: deadline.signal,
                relays: opts.relays,
                eoseTimeout: opts.eoseTimeout ?? DEFAULT_EOSE_TIMEOUT,
            })) {
                if (!message || message[0] !== 'EVENT') continue;

                const event = message[2];
                if (!event || !event.id) continue;

                const address = replaceableAddress(event);
                if (address) {
                    // Keep the newest version of a replaceable/addressable event
                    const previous = newestByAddress.get(address);
                    if (previous && (previous.created_at || 0) >= (event.created_at || 0)) continue;
                    newestByAddress.set(address, event);
                } else {
                    if (seen.has(event.id)) continue;
                    seen.add(event.id);
                }

                events.push(event);
                ingest(event);

                if (eventCallback) {
                    try {
                        const result = eventCallback(event);
                        if (result && typeof result.then === 'function') pending.push(result);
                    } catch (error) {
                        console.error('Nostr event callback failed:', error);
                    }
                }
            }
        } catch (error) {
            // An AbortError is how the pool ends a query (EOSE timeout or our
            // deadline) - it is not a failure worth logging.
            const aborted = error?.name === 'AbortError' || deadline.signal.aborted;
            if (!aborted) {
                console.warn('Nostr query failed:', error);
            }
            // Keep whatever arrived before the failure
        } finally {
            deadline.clear();
        }

        // Drop superseded versions so callers only see the final state
        const finalEvents = events.filter(event => {
            const address = replaceableAddress(event);
            return !address || newestByAddress.get(address) === event;
        });

        if (pending.length > 0) {
            await Promise.allSettled(pending);
        }

        if (completeCallback) {
            try {
                const result = completeCallback(finalEvents);
                if (result && typeof result.then === 'function') await result;
            } catch (error) {
                console.error('Nostr completion callback failed:', error);
            }
        }
        return finalEvents;
    }

    /**
     * Progressive variant for callers that really want to paint while relays
     * are still answering. Prefer queryEvents() for correctness.
     */
    async function* streamEvents(filters, options = {}) {
        const list = normalizeFilters(filters);
        if (list.length === 0) return;

        const controller = new AbortController();
        const signal = options.signal
            ? AbortSignal.any([options.signal, controller.signal])
            : controller.signal;

        try {
            for await (const message of ensurePool().req(list, {
                signal,
                relays: options.relays,
                eoseTimeout: options.eoseTimeout ?? DEFAULT_EOSE_TIMEOUT,
            })) {
                if (message[0] !== 'EVENT') continue;
                const event = message[2];
                ingest(event);
                yield event;
            }
        } catch (error) {
            if (!controller.signal.aborted) console.warn('Nostr stream failed:', error);
        } finally {
            controller.abort();
        }
    }

    /**
     * Persistent subscription. NRelay1 reconnects and re-sends the REQ, which
     * is what keeps live chat alive across relay hiccups.
     */
    function subscribe(filters, onEvent, options = {}) {
        const list = normalizeFilters(filters);
        const controller = new AbortController();
        const seen = new Set();

        if (list.length > 0 && typeof onEvent === 'function') {
            (async () => {
                try {
                    for await (const message of ensurePool().req(list, {
                        signal: controller.signal,
                        relays: options.relays,
                    })) {
                        if (message[0] !== 'EVENT') continue;
                        const event = message[2];
                        if (seen.has(event.id)) continue;
                        seen.add(event.id);
                        ingest(event);
                        onEvent(event);
                    }
                } catch (error) {
                    if (!controller.signal.aborted) {
                        console.warn('Nostr subscription failed:', error);
                    }
                }
            })();
        }

        return {
            unsubscribe() {
                controller.abort();
            },
        };
    }

    /**
     * Wait for a single event matching predicate. Used by zap/boost receipts.
     */
    function waitForEvent(filters, predicate, options = {}) {
        const list = normalizeFilters(filters);
        const timeout = options.timeout ?? 60000;

        return new Promise((resolve) => {
            const controller = new AbortController();
            const timer = setTimeout(() => {
                controller.abort();
                resolve(null);
            }, timeout);

            (async () => {
                try {
                    for await (const message of ensurePool().req(list, {
                        signal: controller.signal,
                    })) {
                        if (message[0] !== 'EVENT') continue;
                        const event = message[2];
                        ingest(event);
                        if (!predicate || predicate(event)) {
                            clearTimeout(timer);
                            controller.abort();
                            resolve(event);
                            return;
                        }
                    }
                } catch (error) {
                    if (!controller.signal.aborted) {
                        console.warn('Nostr waitForEvent failed:', error);
                    }
                } finally {
                    clearTimeout(timer);
                    if (!controller.signal.aborted) controller.abort();
                }
            })();
        });
    }

    /**
     * Publish to every configured relay and report per-relay acceptance.
     * A publish is successful when at least one relay returns OK.
     */
    async function publish(event, options = {}) {
        const urls = options.relays || getPublishRelays();
        const timeout = options.timeout ?? DEFAULT_PUBLISH_TIMEOUT;
        const accepted = [];
        const failed = [];

        if (urls.length === 0) {
            return { ok: false, accepted, failed: [{ url: null, reason: 'no publish relays' }] };
        }

        return new Promise((resolve) => {
            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                resolve({ ok: accepted.length > 0, accepted: [...accepted], failed: [...failed] });
            };

            const tasks = urls.map(async (url) => {
                const deadline = withTimeout(timeout);
                try {
                    await ensurePool().relay(url).event(event, { signal: deadline.signal });
                    accepted.push(url);
                    // Success on any relay is enough; don't make the UI wait for
                    // a dead relay's timeout.
                    finish();
                } catch (error) {
                    failed.push({ url, reason: error?.message || String(error) });
                } finally {
                    deadline.clear();
                }
            });

            Promise.allSettled(tasks).then(finish);
        });
    }

    function configure(options = {}) {
        providers = {
            ...providers,
            ...options,
        };
        configured = true;
        ensurePool();
        warmUp();
    }

    function setIngestHook(fn) {
        ingestHook = fn;
    }

    function warmUp(urls) {
        const relays = urls || getReadRelays();
        for (const url of relays) {
            if (!isRelayUrl(url)) continue;
            try {
                ensurePool().relay(url);
            } catch (error) {
                console.warn(`Failed to open ${url}:`, error);
            }
        }
    }

    /**
     * Reconcile the pool with the current relay settings. Removed relays are
     * closed; new read relays are opened eagerly so the status UI is accurate.
     */
    function applyRelayConfig() {
        if (!pool) {
            warmUp();
            return;
        }

        const keep = new Set([...getReadRelays(), ...getPublishRelays()]);
        for (const [url, relay] of [...pool.relays]) {
            if (keep.has(url)) continue;
            try {
                relay.close();
            } catch (error) {
                console.warn(`Failed to close ${url}:`, error);
            }
            // NPool keeps its own relay map; drop the instance so a later
            // settings change can reopen it cleanly.
            if (pool._relays && typeof pool._relays.delete === 'function') {
                pool._relays.delete(url);
            }
            relayStatus.delete(url);
        }

        warmUp();
    }

    function getRelayStatus() {
        const known = new Set([...getReadRelays(), ...getPublishRelays()]);
        for (const [url, relay] of (pool ? pool.relays : [])) {
            if (!known.has(url)) continue;
            const status = statusFor(url);
            const readyState = relay.socket?.readyState;
            if (typeof readyState === 'number') {
                status.connected = readyState === 1;
            }
        }

        return [...known].map((url) => {
            const status = statusFor(url);
            return {
                url,
                connected: status.connected,
                latency: status.latency,
                lastError: status.lastError,
            };
        });
    }

    function getRelayUrls() {
        return [...new Set([...getReadRelays(), ...getPublishRelays()])];
    }

    /**
     * Best-effort latency probe. COUNT is cheaper when the relay supports
     * NIP-45; fall back to a one-event REQ when it does not.
     */
    async function measureRelayLatency(url) {
        const relay = ensurePool().relay(url);
        const start = performance.now();
        const deadline = withTimeout(5000);
        let latency = null;

        try {
            await relay.count([{ kinds: [0], limit: 1 }], { signal: deadline.signal });
            latency = Math.round(performance.now() - start);
        } catch {
            try {
                for await (const message of relay.req([{ kinds: [0], limit: 1 }], {
                    signal: deadline.signal,
                })) {
                    if (message[0] === 'EOSE') {
                        latency = Math.round(performance.now() - start);
                        break;
                    }
                }
            } catch {
                latency = null;
            }
        } finally {
            deadline.clear();
        }

        statusFor(url).latency = latency;
        return latency;
    }

    function isConfigured() {
        return configured;
    }

    async function close() {
        if (!pool) return;
        const current = pool;
        pool = null;
        try {
            await current.close();
        } catch (error) {
            console.warn('Failed to close relay pool:', error);
        }
    }

    global.PlebsNostr = {
        configure,
        setIngestHook,
        queryEvents,
        streamEvents,
        subscribe,
        waitForEvent,
        publish,
        warmUp,
        applyRelayConfig,
        getRelayStatus,
        getRelayUrls,
        measureRelayLatency,
        isConfigured,
        close,
    };
})(window);
