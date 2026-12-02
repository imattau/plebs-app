/**
 * Small, dependency-free helpers shared by features.
 *
 * Formatting, escaping, byte/hex/base64 conversion, random ids and the
 * debounce/throttle pair. Nothing here touches app state.
 */

import { t } from '../i18n/index.js';

// Debounce utility function
export function debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func.apply(this, args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(this, args);
    };
}

export function chunkArray(items, size) {
    const chunks = [];
    for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
    return chunks;
}

// Format sats amount
export function formatSats(sats) {
    if (sats >= 1000000) {
        return `${(sats / 1000000).toFixed(1)}M`;
    } else if (sats >= 1000) {
        return `${(sats / 1000).toFixed(1)}K`;
    }
    return sats.toString();
}

// Format sats with exact number (for user-set values like zap goals)
export function formatSatsExact(sats) {
    return sats.toLocaleString();
}

// Format counts amount
export function formatNumber(num) {
    if (num >= 1000000) {
        return `${(num / 1000000).toFixed(1)}M`;
    } else if (num >= 1000) {
        return `${(num / 1000).toFixed(1)}K`;
    }
    return num.toString();
}

// "1 view" / "12 views" — pluralised, translated, abbreviated
export function formatViewCount(count) {
    const numeric = Number(count) || 0;
    const unit = numeric === 1 ? t('stat.view') : t('stat.views');
    return `${formatNumber(numeric)} ${unit}`;
}

// " • 12 views" for inline metadata lines (returns '' when there is no value)
export function viewCountSuffix(count) {
    if (count === null || count === undefined) return '';
    return ` • ${formatViewCount(count)}`;
}

// Format duration
export function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Format timestamp
export function formatTimestamp(timestamp) {
    const date = new Date(timestamp * 1000);
    const now = new Date();
    const diff = now - date;

    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    const weeks = Math.floor(days / 7);
    const months = Math.floor(days / 30);
    const years = Math.floor(days / 365);

    if (years > 0) return years === 1 ? t('time.yearAgo') : t('time.yearsAgo', { n: years });
    if (months > 0) return months === 1 ? t('time.monthAgo') : t('time.monthsAgo', { n: months });
    if (weeks > 0) return weeks === 1 ? t('time.weekAgo') : t('time.weeksAgo', { n: weeks });
    if (days > 0) return days === 1 ? t('time.dayAgo') : t('time.daysAgo', { n: days });
    if (hours > 0) return hours === 1 ? t('time.hourAgo') : t('time.hoursAgo', { n: hours });
    if (minutes > 0) return minutes === 1 ? t('time.minuteAgo') : t('time.minutesAgo', { n: minutes });
    if (seconds > 5) return seconds === 1 ? t('time.secondAgo') : t('time.secondsAgo', { n: seconds });
    return t('time.justNow');
}

// Escape HTML to prevent XSS
export function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;'
    };
    return text.replace(/[&<>]/g, m => map[m]);
}

export function generateRandomId() {
    // Use crypto.getRandomValues for browser compatibility
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
}

export function generateRandomHex(length) {
    const bytes = new Uint8Array(length / 2);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Helper functions for encryption
export function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
}

export function bytesToHex(bytes) {
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export function bytesToBase64(bytes) {
    return btoa(String.fromCharCode.apply(null, bytes));
}

export function base64ToBytes(base64) {
    return new Uint8Array(atob(base64).split('').map(c => c.charCodeAt(0)));
}

export function addPKCS7Padding(data) {
    const blockSize = 16;
    const padding = blockSize - (data.length % blockSize);
    const padded = new Uint8Array(data.length + padding);
    padded.set(data);
    padded.fill(padding, data.length);
    return padded;
}

export function removePKCS7Padding(data) {
    const padding = data[data.length - 1];
    return data.slice(0, data.length - padding);
}

export function getUserColor(pubkey) {
    let hash = 0;
    for (let i = 0; i < pubkey.length; i++) {
        hash = pubkey.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
}

