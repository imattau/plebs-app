/**
 * Relay connection indicator and dropdown.
 *
 * Reads live status from PlebsNostr; the relay list comes from config.
 */
import { RELAY_URLS } from '../core/config.js';

export let relayStatusDropdownVisible = false;

export function createRelayStatusIndicator() {
    // Remove existing indicator if any
    const existing = document.querySelector('.relay-status-indicator');
    if (existing) existing.remove();

    const existingDropdown = document.querySelector('.relay-status-dropdown');
    if (existingDropdown) existingDropdown.remove();

    const indicator = document.createElement('div');
    indicator.className = 'relay-status-indicator';
    indicator.setAttribute('role', 'status');
    indicator.setAttribute('aria-live', 'polite');
    indicator.onclick = toggleRelayStatusDropdown;

    const dropdown = document.createElement('div');
    dropdown.className = 'relay-status-dropdown';
    dropdown.id = 'relayStatusDropdown';

    document.body.appendChild(indicator);
    document.body.appendChild(dropdown);

    updateRelayStatusIndicator();
}

export function updateRelayStatusIndicator() {
    const indicator = document.querySelector('.relay-status-indicator');
    if (!indicator) return;

    // Only show read relays in the status indicator (not publish-only relays like sendit)
    const displayRelays = RELAY_URLS;
    const statuses = new Map(PlebsNostr.getRelayStatus().map((entry) => [entry.url, entry]));
    let connectedCount = 0;
    let totalLatency = 0;
    let latencyCount = 0;

    displayRelays.forEach(url => {
        const entry = statuses.get(url);
        if (entry?.connected) {
            connectedCount++;
            if (entry.latency) {
                totalLatency += entry.latency;
                latencyCount++;
            }
        }
    });

    const avgLatency = latencyCount > 0 ? Math.round(totalLatency / latencyCount) : null;
    const status = connectedCount === 0 ? 'disconnected' :
        connectedCount < displayRelays.length / 2 ? 'connecting' : 'connected';

    indicator.innerHTML = `
        <span class="status-dot ${status}"></span>
        <span class="relay-count">${connectedCount}/${displayRelays.length}</span>
        ${avgLatency ? `<span class="latency">${avgLatency}ms</span>` : ''}
    `;
    indicator.title = `${connectedCount} of ${displayRelays.length} relays connected`;

    // Update dropdown if visible
    if (relayStatusDropdownVisible) {
        updateRelayStatusDropdown();
    }
}

export function toggleRelayStatusDropdown() {
    const dropdown = document.getElementById('relayStatusDropdown');
    if (!dropdown) return;

    relayStatusDropdownVisible = !relayStatusDropdownVisible;
    dropdown.classList.toggle('active', relayStatusDropdownVisible);

    if (relayStatusDropdownVisible) {
        updateRelayStatusDropdown();
    }
}

export function updateRelayStatusDropdown() {
    const dropdown = document.getElementById('relayStatusDropdown');
    if (!dropdown) return;

    // Only show read relays in the dropdown (not publish-only relays like sendit)
    const displayRelays = RELAY_URLS;
    const statuses = new Map(PlebsNostr.getRelayStatus().map((entry) => [entry.url, entry]));

    let html = '<h4>Relay Connections</h4>';

    displayRelays.forEach(url => {
        const entry = statuses.get(url);
        const isConnected = Boolean(entry?.connected);
        const latency = entry?.latency;
        const latencyClass = latency ? (latency < 200 ? 'fast' : latency < 500 ? 'medium' : 'slow') : '';

        html += `
            <div class="relay-item">
                <span class="relay-url">${url.replace('wss://', '')}</span>
                <div class="relay-info">
                    ${latency ? `<span class="relay-latency ${latencyClass}">${latency}ms</span>` : ''}
                    <span class="status-dot ${isConnected ? 'connected' : 'disconnected'}"></span>
                </div>
            </div>
        `;
    });

    dropdown.innerHTML = html;
}

document.addEventListener('click', (e) => {
    if (relayStatusDropdownVisible &&
        !e.target.closest('.relay-status-indicator') &&
        !e.target.closest('.relay-status-dropdown')) {
        relayStatusDropdownVisible = false;
        const dropdown = document.getElementById('relayStatusDropdown');
        if (dropdown) dropdown.classList.remove('active');
    }
});

