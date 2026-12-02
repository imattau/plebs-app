/**
 * Promise-free confirmation dialog.
 *
 * Callers pass a callback; the confirm button runs it after the modal closes.
 * The modal markup lives in index.html.
 */
export let confirmModalCallback = null;

export function showConfirmModal(title, message, onConfirm, options = {}) {
    const modal = document.getElementById('confirmModal');
    const titleEl = document.getElementById('confirmModalTitle');
    const messageEl = document.getElementById('confirmModalMessage');
    const confirmBtn = document.getElementById('confirmModalBtn');

    titleEl.textContent = title;
    messageEl.textContent = message;
    confirmBtn.textContent = options.confirmText || 'Confirm';

    // Add danger class for destructive actions
    if (options.danger) {
        confirmBtn.classList.add('danger');
    } else {
        confirmBtn.classList.remove('danger');
    }

    confirmModalCallback = onConfirm;
    confirmBtn.onclick = () => {
        // Save callback reference before hiding (which clears it)
        const callback = confirmModalCallback;
        hideConfirmModal();
        if (callback) {
            callback();
        }
    };

    modal.classList.add('active');
}

export function hideConfirmModal() {
    const modal = document.getElementById('confirmModal');
    modal.classList.remove('active');
    confirmModalCallback = null;
}

export function cancelConfirmModal() {
    hideConfirmModal();
}

