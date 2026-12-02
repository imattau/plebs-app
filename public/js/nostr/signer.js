/**
 * Deferred signer binding.
 *
 * Signing still lives in the entry point (extension, private key and NIP-46
 * connections). Domain modules depend on this stable `signEvent` import
 * instead, and the entry point installs the implementation once at startup.
 */
let signer = null;

/** Install the app's event signer. Called once by app.js. */
export function setEventSigner(fn) {
    signer = fn;
}

/** Sign an event with the installed signer. */
export async function signEvent(event) {
    if (!signer) throw new Error('No event signer configured');
    return signer(event);
}
