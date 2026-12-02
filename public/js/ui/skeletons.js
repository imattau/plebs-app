/**
 * Skeleton placeholders shown while relay events arrive.
 *
 * Pure DOM-string builders; they never read feature state.
 */
export function createSkeletonCard() {
    return `
        <div class="video-card skeleton-card">
            <div class="skeleton skeleton-thumbnail"></div>
            <div class="video-info">
                <div class="skeleton-info">
                    <div class="skeleton skeleton-avatar"></div>
                    <div class="skeleton-details">
                        <div class="skeleton skeleton-text title"></div>
                        <div class="skeleton skeleton-text subtitle"></div>
                        <div class="skeleton skeleton-text small"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

export function createShortSkeletonCard() {
    return `
        <div class="video-card short-card skeleton-card skeleton-short-card">
            <div class="skeleton skeleton-thumbnail"></div>
            <div class="video-info">
                <div class="skeleton-info">
                    <div class="skeleton skeleton-avatar"></div>
                    <div class="skeleton-details">
                        <div class="skeleton skeleton-text title"></div>
                        <div class="skeleton skeleton-text subtitle"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

export function showSkeletonGrid(container, count = 8) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
        skeletons += createSkeletonCard();
    }
    container.innerHTML = `<div class="video-grid">${skeletons}</div>`;
}

export function createSkeletonFollowingUserCard() {
    return `
        <div class="following-user-card skeleton-user-card">
            <div class="skeleton skeleton-user-avatar-large"></div>
            <div class="skeleton skeleton-text skeleton-user-name"></div>
            <div class="skeleton skeleton-text skeleton-user-nip05"></div>
        </div>
    `;
}

export function createSkeletonUserSearchCard() {
    return `
        <div class="user-search-card skeleton-user-card">
            <div class="skeleton skeleton-user-avatar-medium"></div>
            <div class="skeleton-user-info">
                <div class="skeleton skeleton-text skeleton-user-name-wide"></div>
                <div class="skeleton skeleton-text skeleton-user-nip05"></div>
                <div class="skeleton skeleton-text skeleton-user-about"></div>
            </div>
        </div>
    `;
}

export function showSkeletonFollowingUsersGrid(container, count = 6) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
        skeletons += createSkeletonFollowingUserCard();
    }
    container.innerHTML = skeletons;
}

export function showSkeletonUserSearchGrid(container, count = 3) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
        skeletons += createSkeletonUserSearchCard();
    }
    container.innerHTML = skeletons;
}

export function createLiveStreamSkeletonCard() {
    return `
        <div class="video-card skeleton-card skeleton-live-card">
            <div class="skeleton skeleton-thumbnail">
                <div class="skeleton-live-badge"></div>
                <div class="skeleton-live-viewers"></div>
            </div>
            <div class="video-info">
                <div class="skeleton-info">
                    <div class="skeleton skeleton-avatar"></div>
                    <div class="skeleton-details">
                        <div class="skeleton skeleton-text title"></div>
                        <div class="skeleton skeleton-text subtitle"></div>
                    </div>
                </div>
                <div class="skeleton skeleton-text skeleton-title-large"></div>
                <div class="skeleton skeleton-text small"></div>
            </div>
        </div>
    `;
}

export function showLiveStreamSkeletonGrid(container, count = 4) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
        skeletons += createLiveStreamSkeletonCard();
    }
    container.innerHTML = skeletons;
}

