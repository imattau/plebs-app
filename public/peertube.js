/* global hideCreateModal, hidePeertubeModal, currentUser, ensureLoggedIn, showCreateModal, showToast, navigateTo, videoEventLinks, allEvents, generateVideoDTag, createNip71VideoEvent, signEvent, createLegacyNip71VideoEvent, createKind1VideoEvent, publishEvent, escapeHtml, t, formatNumber, showConfirmModal, runAfterLogin */
const peertubeImportState = {
    metadata: null,
    lastFetched: null,
    streamUrlOverride: '',
    magnet: '',
    streams: [],
    selectedUrl: '',
    step: 1,
    requestId: 0,
    importedUrl: ''
};

let peertubeAutoFetchTimer = null;
let lastPeertubeUrlRequested = '';
let peertubeAutoFetchInitialized = false;

const PEERTUBE_CORS_PROXY = 'https://proxy.shakespeare.diy/?url=';
const PEERTUBE_METADATA_SLOW_THRESHOLD_MS = 4000;
const PEERTUBE_API_FETCH_TIMEOUT_MS = 20000;
const PEERTUBE_MAX_MIRRORS = 4;

// ===== Modal lifecycle =====

function showPeertubeModal() {
    if (!currentUser) {
        // Remember the intent so the importer reopens after login instead of
        // dumping the user back on the homepage.
        if (typeof runAfterLogin === 'function') {
            runAfterLogin(() => showPeertubeModal());
        }
        ensureLoggedIn();
        return;
    }

    hideCreateModal();
    resetPeertubeImportForm();
    document.getElementById('peertubeModal').classList.add('active');
    setupPeertubeUrlAutoFetch();

    const urlInput = document.getElementById('peertubeUrl');
    if (urlInput) {
        requestAnimationFrame(() => urlInput.focus());
    }
}

function hidePeertubeModal() {
    document.getElementById('peertubeModal').classList.remove('active');
}

function backToCreateModalFromPeertube() {
    hidePeertubeModal();
    showCreateModal();
}

function handlePeertubeBack() {
    if (peertubeImportState.step > 1) {
        peertubeGoToStep(peertubeImportState.step - 1);
        return;
    }
    backToCreateModalFromPeertube();
}

function resetPeertubeImportForm() {
    const form = document.getElementById('peertubeImportForm');
    if (form) {
        form.reset();
    }
    peertubeImportState.metadata = null;
    peertubeImportState.lastFetched = null;
    peertubeImportState.streamUrlOverride = '';
    peertubeImportState.magnet = '';
    peertubeImportState.streams = [];
    peertubeImportState.selectedUrl = '';
    peertubeImportState.importedUrl = '';
    peertubeImportState.requestId++;
    lastPeertubeUrlRequested = '';
    clearTimeout(peertubeAutoFetchTimer);

    const streamInput = document.getElementById('peertubeStreamUrl');
    if (streamInput) streamInput.value = '';

    const preview = document.getElementById('peertubePreview');
    if (preview) {
        preview.innerHTML = '';
        preview.hidden = true;
    }

    const qualityGroup = document.getElementById('peertubeQualityGroup');
    if (qualityGroup) qualityGroup.hidden = true;

    const qualitySelect = document.getElementById('peertubeQuality');
    if (qualitySelect) qualitySelect.innerHTML = '';

    const continueBtn = document.getElementById('peertubeContinueBtn');
    if (continueBtn) continueBtn.disabled = true;

    setPeertubeStatus('');
    setPeertubeSubmitStatus('');
    setPeertubeLoading(false);
    updatePeertubeWebTorrentHint('WebTorrent will only run if a magnet is available.', 'info');
    configurePeertubeWebTorrentCheckbox(false);
    peertubeGoToStep(1, { silent: true });
}

// ===== Wizard navigation =====

function peertubeGoToStep(step, options = {}) {
    const target = Math.min(3, Math.max(1, Number(step) || 1));

    if (target === 2 && !canAdvanceFromLinkStep()) {
        return;
    }
    if (target === 3 && !validatePeertubeDetails()) {
        return;
    }
    if (target === 3) {
        populatePeertubeReview();
    }

    peertubeImportState.step = target;

    const panels = {
        1: document.getElementById('peertubeStep1'),
        2: document.getElementById('peertubeStep2'),
        3: document.getElementById('peertubeStep3')
    };
    Object.entries(panels).forEach(([index, panel]) => {
        if (!panel) return;
        panel.hidden = Number(index) !== target;
    });

    document.querySelectorAll('#peertubeWizardSteps .wizard-step').forEach(el => {
        const index = Number(el.dataset.step);
        el.classList.toggle('active', index === target);
        el.classList.toggle('done', index < target);
        el.setAttribute('aria-current', index === target ? 'step' : 'false');
    });

    const backBtn = document.getElementById('peertubeBackBtn');
    if (backBtn) {
        backBtn.title = target === 1 ? 'Back to Create' : 'Back to previous step';
    }

    if (options.silent) return;

    const focusTarget =
        target === 1 ? document.getElementById('peertubeUrl') :
            target === 2 ? document.getElementById('peertubeTitle') :
                document.getElementById('peertubeImportBtn');
    if (focusTarget) {
        requestAnimationFrame(() => focusTarget.focus());
    }
}

function canAdvanceFromLinkStep() {
    const url = document.getElementById('peertubeUrl')?.value.trim() || '';
    if (!url) {
        setPeertubeStatus('Paste a PeerTube video link to continue.', 'error');
        return false;
    }
    const parsed = parsePeertubeVideoUrl(url);
    if (!parsed || !parsed.id) {
        setPeertubeStatus('That does not look like a PeerTube video link.', 'error');
        return false;
    }
    const title = document.getElementById('peertubeTitle')?.value.trim();
    if (!peertubeImportState.metadata && !title) {
        setPeertubeStatus('We could not read this link. Continue anyway to fill in the details yourself.', 'info');
    }
    return true;
}

function validatePeertubeDetails() {
    const title = document.getElementById('peertubeTitle')?.value.trim();
    const tags = document.getElementById('peertubeTags')?.value.trim();

    if (!title) {
        setPeertubeStatus('Add a title before continuing.', 'error');
        peertubeGoToStep(2, { silent: true });
        document.getElementById('peertubeTitle')?.focus();
        return false;
    }
    if (!tags) {
        setPeertubeStatus('Add at least one tag before continuing.', 'error');
        peertubeGoToStep(2, { silent: true });
        document.getElementById('peertubeTags')?.focus();
        return false;
    }
    setPeertubeStatus('');
    return true;
}

// ===== Status helpers =====

function setPeertubeStatus(message, type = 'info') {
    const statusEl = document.getElementById('peertubeMetaStatus');
    if (!statusEl) return;
    statusEl.textContent = message || '';
    ['success', 'error', 'info'].forEach(cls => statusEl.classList.remove(cls));
    if (message && type) statusEl.classList.add(type);
}

function setPeertubeSubmitStatus(message, type = 'info') {
    const statusEl = document.getElementById('peertubeSubmitStatus');
    if (!statusEl) return;
    statusEl.textContent = message || '';
    ['success', 'error', 'info'].forEach(cls => statusEl.classList.remove(cls));
    if (message && type) statusEl.classList.add(type);
}

function setPeertubeLoading(isLoading, message = 'Checking instance…') {
    const container = document.getElementById('peertubeLoadState');
    const label = document.getElementById('peertubeLoadText');
    const fetchBtn = document.getElementById('peertubeFetchBtn');

    if (label) label.textContent = message;
    if (container) container.hidden = !isLoading;
    if (fetchBtn) {
        fetchBtn.disabled = isLoading;
        fetchBtn.textContent = isLoading ? 'Checking…' : 'Check link';
    }
}

function updatePeertubeWebTorrentHint(message, type = 'info') {
    const hintEl = document.getElementById('peertubeWebTorrentHint');
    if (!hintEl) return;
    hintEl.textContent = message;
    ['success', 'error', 'info'].forEach(cls => hintEl.classList.remove(cls));
    if (type) {
        hintEl.classList.add(type);
    }
}

function configurePeertubeWebTorrentCheckbox(enabled) {
    const checkbox = document.getElementById('peertubeAllowWebTorrent');
    if (!checkbox) return;
    checkbox.disabled = !enabled;
    if (!enabled) {
        checkbox.checked = false;
    }
}

// ===== URL input handling =====

function setupPeertubeUrlAutoFetch() {
    const urlInput = document.getElementById('peertubeUrl');
    if (!urlInput || peertubeAutoFetchInitialized) {
        return;
    }
    peertubeAutoFetchInitialized = true;

    urlInput.addEventListener('input', () => {
        clearTimeout(peertubeAutoFetchTimer);

        // Any edit invalidates the previous lookup
        peertubeImportState.metadata = null;
        peertubeImportState.streams = [];
        peertubeImportState.selectedUrl = '';
        lastPeertubeUrlRequested = '';
        const continueBtn = document.getElementById('peertubeContinueBtn');
        if (continueBtn) continueBtn.disabled = true;
        const preview = document.getElementById('peertubePreview');
        if (preview) preview.hidden = true;
        setPeertubeStatus('');

        const value = urlInput.value.trim();
        if (!value) {
            setPeertubeLoading(false);
            return;
        }

        peertubeAutoFetchTimer = setTimeout(() => {
            if (value !== lastPeertubeUrlRequested) {
                fetchPeertubeMetadata({ auto: true });
            }
        }, 700);
    });

    // Paste is the common path - look the link up straight away
    urlInput.addEventListener('paste', () => {
        setTimeout(() => fetchPeertubeMetadata({ auto: true }), 50);
    });
}

// ===== Metadata lookup =====

async function fetchPeertubeMetadata({ auto = false } = {}) {
    const urlInput = document.getElementById('peertubeUrl');
    if (!urlInput) return;

    const url = urlInput.value.trim();
    if (!url) {
        setPeertubeStatus('Enter a PeerTube link to continue.', 'error');
        return;
    }

    const parsed = parsePeertubeVideoUrl(url);
    if (!parsed || !parsed.id) {
        setPeertubeStatus('That does not look like a PeerTube video link. It should look like https://instance/w/abc123.', 'error');
        return;
    }

    lastPeertubeUrlRequested = url;
    const requestId = ++peertubeImportState.requestId;

    setPeertubeStatus('');
    setPeertubeLoading(true, auto ? 'Reading video details…' : 'Checking instance…');

    const slowTimer = setTimeout(() => {
        if (requestId === peertubeImportState.requestId) {
            setPeertubeLoading(true, 'This instance is slow to answer — still trying…');
        }
    }, PEERTUBE_METADATA_SLOW_THRESHOLD_MS);

    try {
        const { metadata, status } = await fetchPeertubeVideoMetadataFromApi(parsed.origin, parsed.id);
        if (requestId !== peertubeImportState.requestId) return;

        applyPeertubeMetadata(metadata, parsed, status);
    } catch (error) {
        if (requestId !== peertubeImportState.requestId) return;

        console.warn('[Peertube] metadata fetch failed:', error);
        peertubeImportState.metadata = null;
        peertubeImportState.streams = [];
        peertubeImportState.selectedUrl = '';
        peertubeImportState.magnet = '';

        const detail = error?.message ? ` (${error.message})` : '';
        setPeertubeStatus(`Could not read this link${detail}. You can still import by pasting a direct stream URL in the details step.`, 'error');
        updatePeertubeWebTorrentHint('No torrent or stream details available for this link.', 'info');
        configurePeertubeWebTorrentCheckbox(false);

        const overrideGroup = document.getElementById('peertubeStreamOverrideGroup');
        if (overrideGroup) overrideGroup.hidden = false;

        // Manual path: let the user continue and type everything themselves
        const continueBtn = document.getElementById('peertubeContinueBtn');
        if (continueBtn) continueBtn.disabled = false;
    } finally {
        clearTimeout(slowTimer);
        if (requestId === peertubeImportState.requestId) {
            setPeertubeLoading(false);
        }
    }
}

function applyPeertubeMetadata(metadata, parsed, status) {
    peertubeImportState.metadata = metadata;
    peertubeImportState.lastFetched = Date.now();

    const titleInput = document.getElementById('peertubeTitle');
    const descriptionInput = document.getElementById('peertubeDescription');
    const tagsInput = document.getElementById('peertubeTags');
    const authorInput = document.getElementById('peertubeAuthor');
    const thumbnailInput = document.getElementById('peertubeThumbnail');

    if (titleInput && metadata.name) titleInput.value = metadata.name;
    if (descriptionInput && metadata.description) descriptionInput.value = metadata.description;
    if (tagsInput && Array.isArray(metadata.tags)) tagsInput.value = metadata.tags.join(', ');

    const owner = metadata.account || metadata.owner || metadata.user || null;
    if (authorInput && owner) {
        const username = owner.name || owner.username || '';
        const host = owner.host || parsed.host || '';
        const creator = username && host ? `${username}@${host}` : (username || owner.displayName || '');
        if (creator) authorInput.value = creator;
    }

    if (thumbnailInput) {
        const thumb = pickPeertubeThumbnail(metadata, parsed.origin);
        if (thumb) thumbnailInput.value = thumb;
    }

    const nsfwCheckbox = document.getElementById('peertubeNSFW');
    if (nsfwCheckbox) nsfwCheckbox.checked = !!metadata.nsfw;

    // Playable streams, best first
    peertubeImportState.streams = buildPeertubeStreams(metadata);
    peertubeImportState.selectedUrl = peertubeImportState.streams[0]?.url || '';
    const streamInput = document.getElementById('peertubeStreamUrl');
    if (streamInput) streamInput.value = peertubeImportState.selectedUrl;

    populatePeertubeQualitySelect();
    renderPeertubePreview(metadata, parsed);
    renderPeertubeReviewThumb();

    const extractedMagnet = findPeertubeMagnet(metadata);
    peertubeImportState.magnet = extractedMagnet;
    if (extractedMagnet) {
        updatePeertubeWebTorrentHint('Magnet found — WebTorrent playback can be enabled.', 'success');
        configurePeertubeWebTorrentCheckbox(true);
    } else {
        updatePeertubeWebTorrentHint('No magnet provided by this instance; WebTorrent stays off.', 'info');
        configurePeertubeWebTorrentCheckbox(false);
    }

    const statusNote = status === 206 ? ' (partial response)' : status && status !== 200 ? ` (status ${status})` : '';
    const qualityCount = peertubeImportState.streams.filter(stream => !stream.alternative).length;
    setPeertubeStatus(
        qualityCount
            ? `Found ${qualityCount} playable quality${qualityCount === 1 ? '' : ' options'}${statusNote}.`
            : `Details loaded${statusNote}, but no playable stream was listed. Check the link before importing.`,
        qualityCount ? 'success' : 'info'
    );

    // Manual imports need a stream URL - surface the field when we found none
    const overrideGroup = document.getElementById('peertubeStreamOverrideGroup');
    if (overrideGroup) {
        overrideGroup.hidden = qualityCount > 0;
    }

    const continueBtn = document.getElementById('peertubeContinueBtn');
    if (continueBtn) continueBtn.disabled = false;
}

function pickPeertubeThumbnail(metadata, origin) {
    const relative = metadata.thumbnailPath || metadata.previewPath || '';
    if (relative) {
        return relative.startsWith('/') ? origin + relative : relative;
    }
    if (metadata.thumbnailUrl) return metadata.thumbnailUrl;
    const generated = Array.isArray(metadata.thumbnails)
        ? metadata.thumbnails.find(item => item && item.fileUrl && item.width >= 640) || metadata.thumbnails[0]
        : null;
    return generated?.fileUrl || '';
}

function renderPeertubePreview(metadata, parsed) {
    const preview = document.getElementById('peertubePreview');
    if (!preview) return;

    const thumbnail = pickPeertubeThumbnail(metadata, parsed.origin);
    const duration = Number(metadata.duration) || 0;
    const streamCount = peertubeImportState.streams.length;

    preview.innerHTML = `
        ${thumbnail ? `<div class="import-thumb"><img src="${escapeHtml(thumbnail)}" alt="" loading="lazy"
            onerror="this.parentElement.style.display='none'"></div>` : ''}
        <div class="import-body">
            <strong>${escapeHtml(metadata.name || 'PeerTube video')}</strong>
            <div class="import-desc">${escapeHtml(metadata.description || 'No description provided by the instance.')}</div>
            <div class="import-meta">
                ${escapeHtml(parsed.host || parsed.origin)}
                ${duration ? ` · ${formatDurationShort(duration)}` : ''}
                ${streamCount ? ` · ${streamCount} quality option${streamCount === 1 ? '' : 's'}` : ''}
            </div>
        </div>
    `;
    preview.hidden = false;
}

function formatDurationShort(seconds) {
    const total = Math.max(0, Math.round(seconds));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
        return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
}

function populatePeertubeQualitySelect() {
    const group = document.getElementById('peertubeQualityGroup');
    const select = document.getElementById('peertubeQuality');
    if (!group || !select) return;

    // One entry per resolution for humans; the download mirrors stay internal
    const primaryStreams = peertubeImportState.streams.filter(stream => !stream.alternative);
    const options = primaryStreams.length ? primaryStreams : peertubeImportState.streams;

    select.innerHTML = '';

    if (options.length < 2) {
        group.hidden = true;
        return;
    }

    options.forEach(stream => {
        const option = document.createElement('option');
        option.value = stream.url;
        option.textContent = stream.label;
        select.appendChild(option);
    });
    select.value = peertubeImportState.selectedUrl;
    group.hidden = false;
}

function populatePeertubeReview() {
    const titleEl = document.getElementById('peertubeReviewTitle');
    const metaEl = document.getElementById('peertubeReviewMeta');
    const tagsEl = document.getElementById('peertubeReviewTags');

    const url = document.getElementById('peertubeUrl')?.value.trim() || '';
    const parsed = parsePeertubeVideoUrl(url);
    const title = document.getElementById('peertubeTitle')?.value.trim() || 'Untitled';
    const tags = (document.getElementById('peertubeTags')?.value || '')
        .split(',').map(tag => tag.trim()).filter(Boolean);
    const isNSFW = !!document.getElementById('peertubeNSFW')?.checked;
    const streamCount = peertubeImportState.streams.length;

    if (titleEl) titleEl.textContent = title;
    if (metaEl) {
        const parts = [];
        if (parsed?.host) parts.push(parsed.host);
        if (streamCount) parts.push(`${streamCount} quality option${streamCount === 1 ? '' : 's'}`);
        if (isNSFW) parts.push('NSFW');
        parts.push('hosted on PeerTube');
        metaEl.textContent = parts.join(' · ');
    }
    if (tagsEl) {
        tagsEl.innerHTML = tags.slice(0, 8).map(tag => `<span class="review-tag">#${escapeHtml(tag)}</span>`).join('');
    }
    renderPeertubeReviewThumb();
}

function renderPeertubeReviewThumb() {
    const img = document.getElementById('peertubeReviewThumb');
    const thumb = document.getElementById('peertubeThumbnail')?.value.trim() || '';
    if (!img) return;
    if (thumb) {
        img.src = thumb;
        img.alt = '';
    } else {
        img.removeAttribute('src');
    }
}

// ===== Stream discovery =====

/**
 * Normalise every playable rendition the instance advertises into one list,
 * best first. Public API responses only expose `streamingPlaylists[].files`,
 * owner responses add `files`/`sourceFiles`, so all three are considered.
 */
function buildPeertubeStreams(metadata) {
    if (!metadata) return [];

    const streams = [];
    const seen = new Set();

    const addStream = (url, { label, height = 0, width = 0, size = 0, mime = "", kind = "file", alternative = false } = {}) => {
        if (!url || typeof url !== 'string') return;
        const trimmed = url.trim();
        if (!trimmed || seen.has(trimmed)) return;
        if (!/^https?:\/\//i.test(trimmed)) return;
        seen.add(trimmed);
        streams.push({
            url: trimmed,
            label: label || (height ? `${height}p` : 'Stream'),
            height: Number(height) || 0,
            width: Number(width) || 0,
            size: Number(size) || 0,
            mime: mime || 'video/mp4',
            kind,
            alternative
        });
    };

    const addFile = (file) => {
        if (!file || typeof file !== 'object') return;
        if (file.hasVideo === false) return; // audio-only rendition
        const height = file.height || file.resolution?.id || 0;
        const width = file.width || 0;
        const label = file.resolution?.label || (height ? `${height}p` : '');
        // Prefer the static rendition (always served) over the download endpoint
        addStream(file.fileUrl, { label, height, width, size: file.size, mime: file.mime || '' });
        addStream(file.fileDownloadUrl, {
            label: label ? `${label} (download)` : '',
            height,
            width,
            size: file.size,
            mime: file.mime || '',
            alternative: true
        });
    };

    (metadata.streamingPlaylists || []).forEach(playlist => {
        (playlist?.files || []).forEach(addFile);
    });
    (metadata.files || []).forEach(addFile);
    (metadata.sourceFiles || []).forEach(addFile);

    // Adaptive HLS as a last-resort candidate - the player can drive it with hls.js
    (metadata.streamingPlaylists || []).forEach(playlist => {
        if (playlist?.playlistUrl) {
            addStream(playlist.playlistUrl, { label: 'HLS (adaptive)', kind: 'hls', mime: 'application/x-mpegURL' });
        }
    });

    // Highest resolution first, files before HLS, bigger files first as a tiebreak
    streams.sort((a, b) => {
        const kindWeight = (stream) => (stream.kind === 'hls' ? 1 : 0);
        if (kindWeight(a) !== kindWeight(b)) return kindWeight(a) - kindWeight(b);
        if (b.height !== a.height) return b.height - a.height;
        return b.size - a.size;
    });

    return streams;
}

// Backwards-compatible shape used by the video player
function gatherPeertubeStreamCandidates(metadata) {
    return buildPeertubeStreams(metadata).map(stream => ({
        url: stream.url,
        label: stream.label
    }));
}

function findPeertubeMagnet(metadata) {
    if (!metadata) return '';
    if (Array.isArray(metadata.streamingPlaylists)) {
        for (const playlist of metadata.streamingPlaylists) {
            const files = playlist?.files || [];
            for (const file of files) {
                if (file?.magnetUri) return file.magnetUri;
                if (file?.torrentUrl) return file.torrentUrl;
                if (file?.torrentDownloadUrl) return file.torrentDownloadUrl;
            }
        }
    }
    if (Array.isArray(metadata.files)) {
        for (const file of metadata.files) {
            if (file?.magnetUri) return file.magnetUri;
        }
    }
    return '';
}

function parsePeertubeVideoUrl(value) {
    try {
        const parsedUrl = new URL(value);
        const segments = parsedUrl.pathname.split('/').filter(Boolean);
        let videoId = null;
        const watchIndex = segments.indexOf('watch');
        const videosIndex = segments.indexOf('videos');

        if (watchIndex !== -1 && segments.length > watchIndex + 1) {
            videoId = segments[watchIndex + 1];
        } else if (videosIndex !== -1 && segments[videosIndex + 1] === 'embed' && segments[videosIndex + 2]) {
            videoId = segments[videosIndex + 2];
        } else if (segments.length > 0) {
            // Short links (/w/<shortUUID>) and anything that ends in an id
            videoId = segments[segments.length - 1];
        }

        return {
            origin: parsedUrl.origin,
            host: parsedUrl.host,
            id: videoId
        };
    } catch (e) {
        return null;
    }
}

// ===== API access =====

function fetchWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { signal: controller.signal })
        .finally(() => clearTimeout(timer));
}

async function fetchPeertubeVideoMetadataFromApi(origin, videoId, { timeoutMs = PEERTUBE_API_FETCH_TIMEOUT_MS } = {}) {
    if (!origin || !videoId) {
        throw new Error('Missing PeerTube instance or video id');
    }

    const normalizedOrigin = origin.replace(/\/+$/, '');
    const requestUrl = `${normalizedOrigin}/api/v1/videos/${encodeURIComponent(videoId)}`;

    // Instances behind strict CORS are common, so fall back to the proxy
    const attempts = [requestUrl, `${PEERTUBE_CORS_PROXY}${encodeURIComponent(requestUrl)}`];
    let lastError = null;

    for (const attemptUrl of attempts) {
        try {
            const response = await fetchWithTimeout(attemptUrl, timeoutMs);
            if (!response.ok) {
                const error = new Error(`instance responded with ${response.status}`);
                error.httpStatus = response.status;
                // 4xx is a definitive answer - no point asking the proxy
                if (response.status >= 400 && response.status < 500) {
                    throw error;
                }
                lastError = error;
                continue;
            }
            const metadata = await response.json();
            return { metadata, status: response.status, requestUrl: attemptUrl };
        } catch (error) {
            lastError = error;
            if (error.httpStatus && error.httpStatus < 500) {
                throw error;
            }
        }
    }

    throw lastError || new Error('could not reach the instance');
}

// ===== Import =====

async function handlePeertubeImport(e) {
    e.preventDefault();

    if (!currentUser) {
        if (!await ensureLoggedIn()) {
            return;
        }
    }

    const url = document.getElementById('peertubeUrl')?.value.trim();
    const title = document.getElementById('peertubeTitle')?.value.trim();
    const description = document.getElementById('peertubeDescription')?.value.trim();
    const tagsValue = document.getElementById('peertubeTags')?.value || '';
    const author = document.getElementById('peertubeAuthor')?.value.trim();
    const nostr = document.getElementById('peertubeNostr')?.value.trim();
    const allowTorrent = document.getElementById('peertubeAllowWebTorrent')?.checked;
    const isNSFW = document.getElementById('peertubeNSFW')?.checked;
    const thumbnail = document.getElementById('peertubeThumbnail')?.value.trim();
    const isShort = false;

    const parsed = parsePeertubeVideoUrl(url || '');
    if (!url || !parsed || !parsed.id) {
        setPeertubeStatus('That does not look like a PeerTube video link.', 'error');
        peertubeGoToStep(1);
        return;
    }
    if (!title) {
        setPeertubeStatus('Add a title before importing.', 'error');
        peertubeGoToStep(2);
        return;
    }

    const tags = tagsValue.split(',').map(tag => tag.trim()).filter(tag => tag);

    const importData = {
        url,
        title,
        description,
        tags,
        author,
        nostr,
        magnet: peertubeImportState.magnet,
        allowTorrent,
        isNSFW,
        isShort,
        thumbnail,
        metadata: peertubeImportState.metadata,
        streams: peertubeImportState.streams,
        streamUrl: document.getElementById('peertubeStreamOverride')?.value.trim() ||
            document.getElementById('peertubeStreamUrl')?.value.trim() ||
            peertubeImportState.selectedUrl,
        parsedInstance: parsed.origin,
        parsedHost: parsed.host,
        videoId: parsed.id
    };

    const existing = findExistingPeertubeImport(parsed.origin, parsed.id);
    if (existing && typeof showConfirmModal === 'function') {
        showConfirmModal(
            'Already imported',
            'This PeerTube video is already on your profile. Import it again as a new post?',
            () => runPeertubeImport(importData),
            { confirmText: 'Import again' }
        );
        return;
    }

    await runPeertubeImport(importData);
}

async function runPeertubeImport(importData) {
    const importBtn = document.getElementById('peertubeImportBtn');

    try {
        const publishedId = await publishPeertubeVideo(importData);
        setPeertubeSubmitStatus('Published to Nostr.', 'success');
        showToast('PeerTube video imported', 'success');

        setTimeout(() => {
            resetPeertubeImportForm();
            hidePeertubeModal();
            navigateTo(publishedId ? `/video/${publishedId}` : '/my-videos');
        }, 900);
    } catch (error) {
        console.error('[Peertube] import failed:', error);
        setPeertubeSubmitStatus(error.message || 'Import failed. Please try again.', 'error');
        showToast(error.message || 'Failed to import PeerTube video', 'error');
    } finally {
        if (importBtn) importBtn.disabled = false;
    }
}

function findExistingPeertubeImport(origin, videoId) {
    if (!origin || !videoId || typeof allEvents === 'undefined') return null;
    const normalizedOrigin = origin.replace(/\/+$/, '');

    for (const event of allEvents.values()) {
        const tags = event.tags || [];
        const instance = tags.find(tag => tag[0] === 'peertube-instance')?.[1];
        const id = tags.find(tag => tag[0] === 'peertube-video-id')?.[1];
        if (id === videoId && instance && instance.replace(/\/+$/, '') === normalizedOrigin) {
            return event;
        }
    }
    return null;
}

function finalizePublishedVideoEvents(addressableEvent, legacyEvent, kind1Event) {
    const eventIds = [addressableEvent.id, legacyEvent.id, kind1Event.id];
    for (const id1 of eventIds) {
        for (const id2 of eventIds) {
            if (id1 !== id2) {
                videoEventLinks.set(id1, id2);
            }
        }
    }

    allEvents.set(addressableEvent.id, addressableEvent);
    allEvents.set(legacyEvent.id, legacyEvent);
    allEvents.set(kind1Event.id, kind1Event);
}

async function publishPeertubeVideo(importData) {
    const submitButton = document.getElementById('peertubeImportBtn');
    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Importing…';
    }

    const originalLabel = 'Import video';
    setPeertubeSubmitStatus('Publishing to Nostr…', 'info');

    try {
        const videoData = await buildPeertubeVideoData(importData);
        videoData.dTag = generateVideoDTag();

        const addressableEvent = createNip71VideoEvent(videoData);
        const signedAddressableEvent = await signEvent(addressableEvent);

        const legacyNip71Event = createLegacyNip71VideoEvent(videoData);
        const signedLegacyEvent = await signEvent(legacyNip71Event);

        const kind1Event = createKind1VideoEvent(videoData, signedAddressableEvent.id);
        const signedKind1Event = await signEvent(kind1Event);

        const [addressablePublished, legacyPublished, kind1Published] = await Promise.all([
            publishEvent(signedAddressableEvent),
            publishEvent(signedLegacyEvent),
            publishEvent(signedKind1Event)
        ]);

        if (!addressablePublished && !legacyPublished && !kind1Published) {
            throw new Error('Could not publish to any relay. Check your connection and try again.');
        }

        finalizePublishedVideoEvents(signedAddressableEvent, signedLegacyEvent, signedKind1Event);
        return signedAddressableEvent.id;
    } catch (error) {
        setPeertubeSubmitStatus(error.message || 'Failed to publish.', 'error');
        throw error;
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = originalLabel;
        }
    }
}

async function buildPeertubeVideoData(importData) {
    const metadata = importData.metadata || {};
    const streams = Array.isArray(importData.streams) && importData.streams.length
        ? importData.streams
        : buildPeertubeStreams(metadata);

    const explicitStreamUrl = importData.streamUrl;
    const selectedStream =
        streams.find(stream => stream.url === explicitStreamUrl) ||
        streams[0] ||
        null;

    const streamUrl = selectedStream?.url || explicitStreamUrl || metadata.streamUrl || metadata.streamingUrl || '';
    if (!streamUrl) {
        throw new Error('No playable stream was found for this video. Try a different PeerTube link.');
    }

    // Everything else becomes a fallback so playback survives a dead rendition:
    // one mirror per other resolution first, then download/HLS alternates.
    const primaryMirrors = streams.filter(stream => !stream.alternative && stream.url !== streamUrl);
    const alternateMirrors = streams.filter(stream => stream.alternative && stream.url !== streamUrl)
        .concat(streams.filter(stream => stream.kind === 'hls' && stream.url !== streamUrl));
    const mirrors = [...primaryMirrors, ...alternateMirrors]
        .slice(0, PEERTUBE_MAX_MIRRORS)
        .map(stream => ({ url: stream.url }));
    const fallbackUrls = mirrors.map(mirror => mirror.url);

    const tags = (importData.tags || []).map(tag => tag.toLowerCase()).filter(tag => tag);
    if (!tags.includes('peertube')) {
        tags.push('peertube');
    }
    if (importData.isNSFW && !tags.includes('nsfw')) {
        tags.push('nsfw');
    }

    const duration = Math.floor(Number(metadata.duration) || 0);
    const hash = await derivePeertubeHash(importData, metadata, selectedStream);

    return {
        title: importData.title,
        description: importData.description,
        url: streamUrl,
        streamUrl: streamUrl,
        thumbnail: importData.thumbnail || pickPeertubeThumbnail(metadata, importData.parsedInstance || ''),
        preview: metadata.previewUrl || '',
        duration: duration,
        size: selectedStream?.size || metadata.fileSize || 0,
        type: selectedStream?.mime || 'video/mp4',
        width: selectedStream?.width || metadata.width || 0,
        height: selectedStream?.height || metadata.height || 0,
        mirrors: mirrors,
        fallbackUrls: fallbackUrls,
        tags: tags,
        isNSFW: !!importData.isNSFW,
        isShort: !!importData.isShort,
        hash: hash,
        extraTags: buildPeertubeExtraTags(importData, metadata)
    };
}

function buildPeertubeExtraTags(importData, metadata) {
    const tags = [['source', 'peertube']];

    if (importData.parsedInstance) {
        tags.push(['peertube-instance', importData.parsedInstance]);
    }
    if (importData.videoId) {
        tags.push(['peertube-video-id', importData.videoId]);
    }
    if (importData.url) {
        tags.push(['peertube-watch', importData.url]);
    }
    const account = metadata.account || metadata.owner || metadata.user || null;
    let accountCreator = '';
    if (account) {
        const usernamePart = account.name || account.username || '';
        const hostPart = account.host ? `@${account.host}` : '';
        if (usernamePart || hostPart) {
            accountCreator = `${usernamePart}${hostPart}`;
        }
    }
    const creator = importData.author || accountCreator;
    if (creator) {
        tags.push(['peertube-author', creator]);
    }
    if (metadata.account?.nip05) {
        tags.push(['peertube-nip05', metadata.account.nip05]);
    }
    const normalizedPubkey = normalizeNostrPubkey(importData.nostr);
    if (normalizedPubkey) {
        tags.push(['p', normalizedPubkey]);
        tags.push(['peertube-nostr', normalizedPubkey]);
    } else if (importData.nostr) {
        tags.push(['peertube-nostr-raw', importData.nostr]);
    }

    if (importData.allowTorrent) {
        tags.push(['peertube-allow-webtorrent', 'true']);
        if (importData.magnet) {
            tags.push(['peertube-magnet', importData.magnet]);
        }
    }

    return tags;
}

function normalizeNostrPubkey(value) {
    if (!value) return null;
    const trimmed = value.trim();

    try {
        const decoded = window.NostrTools.nip19.decode(trimmed);
        if (decoded?.type === 'npub') {
            return decoded.data;
        }
        if (decoded?.type === 'nprofile' && decoded?.data?.pubkey) {
            return decoded.data.pubkey;
        }
    } catch (error) {
        // not a bech32 value - fall through to hex check
    }

    if (/^[0-9A-Fa-f]{64}$/.test(trimmed)) {
        return trimmed.toLowerCase();
    }

    return null;
}

async function derivePeertubeHash(importData, metadata, selectedStream) {
    const candidate = selectedStream?.sha256 || metadata.hash || metadata.sha256 || metadata.videoHash || '';
    if (candidate) return candidate;

    const fallbackInput = importData.url || metadata.watchUrl || selectedStream?.url || '';
    if (!fallbackInput) return '';

    try {
        const encoder = new TextEncoder();
        const data = encoder.encode(fallbackInput);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hashBuffer)).map(byte => byte.toString(16).padStart(2, '0')).join('');
    } catch (error) {
        console.error('Failed to derive Peertube hash:', error);
        return '';
    }
}

// ===== Wiring =====

document.addEventListener('DOMContentLoaded', () => {
    const peertubeForm = document.getElementById('peertubeImportForm');
    if (peertubeForm) {
        peertubeForm.addEventListener('submit', handlePeertubeImport);
    }

    const qualitySelect = document.getElementById('peertubeQuality');
    if (qualitySelect) {
        qualitySelect.addEventListener('change', (event) => {
            peertubeImportState.selectedUrl = event.target.value;
            const streamInput = document.getElementById('peertubeStreamUrl');
            if (streamInput) streamInput.value = event.target.value;
            populatePeertubeReview();
        });
    }

    const thumbnailInput = document.getElementById('peertubeThumbnail');
    if (thumbnailInput) {
        thumbnailInput.addEventListener('change', renderPeertubeReviewThumb);
    }

    // Keep the review card in sync while editing details
    ['peertubeTitle', 'peertubeTags', 'peertubeNSFW'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => {
            if (peertubeImportState.step === 3) populatePeertubeReview();
        });
    });
});
