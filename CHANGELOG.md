## v2.7.43 - 2026-12-02

Fix: "Don't ask again" on the NSFW and community-warning dialogs is now stored in your synced settings, so the encrypted NIP-78 copy carries it and your other devices stop asking too
Fix: the acceptance is no longer a browser-only flag — it lands in the same payload as "Show NSFW warnings" / "Show community warnings", so the two controls can never disagree
Fix: a browser that already said "don't ask again" before this change has that choice folded into the settings once, so it survives the upgrade and gets published encrypted
Polish: the "Don't ask again" checkbox clears itself after use, so a later re-prompt cannot silently switch the warnings off again

## v2.7.49 - 2026-12-03

Fix: the immersive feed no longer resizes its slides as the mobile browser toolbar hides/shows — the snap height is locked to the visible viewport so a swipe lands on the next video instead of a half-slide
Fix: loading the next batch of shorts is deferred out of the IntersectionObserver callback, so growing the feed no longer interrupts the current snap
Fix: overlay taps are responsive again — touch-action is set on the rail, topbar and profile header, and the profile header no longer hosts a nested scroll container
Fix: Escape no longer closes the shorts feed while a dialog (login, zap, etc.) is open; the dialog handles the key first

## v2.7.48 - 2026-12-03

Add: on phones, tapping an avatar or name in the immersive Shorts feed opens that creator's profile header as the first swipe-up card, followed by a vertical feed of only their Shorts
Add: the header shows avatar, name, NIP-05, bio, Short count, follower count, Zap, and Follow when logged in; the regular desktop profile page is unchanged
Add: when the creator's last Short is reached, a card offers "Back to all Shorts"; the header is the first thing you scroll past, so the feed becomes full-screen after one swipe
Add: the back arrow returns to the exact short you left, pulling extra pages when needed, and the "Back to all Shorts" card returns to the top of the general feed
Fix: the profile-scoped feed is mobile-only; `/shorts/<pubkey>` on desktop redirects to the normal profile page

## v2.7.47 - 2026-12-03

Add: a "Shorts" item in the main sidebar below History, so the feed is one tap away from anywhere; it highlights while the immersive view is open
Add: the label is translated into all 12 shipped languages
Fix: opening `/shorts` from a desktop-sized window now scrolls the home feed to the Shorts row instead of silently dropping the visitor at the top of Home

## v2.7.46 - 2026-12-03

Add: the immersive Shorts rail now shows real counts — likes stream in from the reaction cache, comments are counted from replies, and zaps show the sats total, all patched into the slide without a re-render
Add: tapping Comments opens a bottom sheet over the short with the same threaded comments, sort control, reply box and zap/like actions as the video page — the short pauses while it is open and resumes on close
Add: liking a short reflects the existing "liked" state and refuses to publish a duplicate reaction; the like count updates from the shared reaction cache instead of guessing
Fix: submitting a comment from the Shorts sheet publishes against the short in view instead of the empty `/shorts` route, and the rail count bumps immediately
Fix: the comments sheet reuses one `#main-comment-input` element, so opening it twice no longer leaves duplicate IDs
Perf: the feed renders ten slides at a time and appends the next page as the viewer nears the end, so a long Shorts timeline no longer keeps dozens of full-screen videos in the DOM
Polish: `body.shorts-immersive` gets a viewport min-height so the immersive shell is not a zero-height page under fixed positioning

## v2.7.45 - 2026-12-03

Add: full-screen "Shorts" mode on phones — a vertical swipe feed at /shorts, opened from a "Full screen" button in the Shorts section; desktop keeps the existing grid
Add: swipe paging uses CSS scroll-snap with an IntersectionObserver picking the active slide (the pattern Team Soapbox uses in Ditto's /shorts), so there is no hand-rolled touch handling
Add: the active short autoplays (muted by default), the rest pause and rewind, neighbours preload metadata so a swipe starts instantly; tap to pause, mute button persists across sessions
Add: per-short rail (profile, like, comments, zap, share) and title/tags overlay, plus NSFW blur with "View anyway"
Add: keyboard support (arrows to page, Escape to close) and safe-area padding for notched phones
Fix: leaving the route stops playback, clears the videos and restores the app header

## v2.7.44 - 2026-12-03

Fix: opening a profile no longer waits for the kind-0 event — the router called loadProfile only after fetching the profile for meta tags, so a cold profile showed nothing for ~2.7s. The page (header + skeleton grid) now appears in ~120ms and the metadata lands in the background
Fix: profile videos paint as relay events arrive (first card ~250-380ms after navigation, full grid ~500ms once the relay pool is warm); event-to-card latency is a single callback

## v2.7.43 - 2026-12-03

Fix: profile pages resolve their videos ~10x faster — first card in ~0.2-0.5s instead of ~3s, whole grid by ~1s instead of ~6.5s
Perf: PlebsNostr.queryEvents is now progressive — it streams events from each relay through the callback as they arrive instead of waiting for the slowest relay, so every list (home, tag, search, liked, history, profiles) paints early
Perf: profile no longer blocks on the kind-0 fetch — the cached profile renders instantly and a cold one is patched into the header when it lands
Perf: profile live streams load in parallel with the video grid instead of after it
Perf: the profile video grid inserts cards newest-first using a data-created-at compare (no more innerHTML scans per event), clears placeholders once, and batches lazy-load observation
Perf: the video count for profile stats is reused from the loaded list instead of paging through relays again; follower counts report progress as batches arrive
Fix: replaceable/addressable events (profiles, mute lists, settings, live streams) are de-duplicated by address with the newest version winning, which the streaming query needs
Fix: expected AbortError from a finished relay query is no longer logged as a failure

## v2.7.42 - 2026-12-02

Polish: an emptied grid now explains itself — "Videos from muted accounts are hidden" with Unmute (single account) and Manage muted users, instead of a blank area
Polish: a muted account's profile shows "<name> is muted — their videos and live streams are hidden" instead of an empty grid, and its Shorts/Live sections stay closed
Polish: muted notices replace Trending's generic empty state when the cards were removed by muting
Polish: section headings stay visible with the notice, so the reason for missing rows is obvious

## v2.7.41 - 2026-12-02

Fix: muting an account now removes their videos, shorts and live streams from every feed on screen immediately — no reload, no "hidden content" placeholder
Fix: sections that only held the muted account's videos collapse (Featured topics, Live, Shorts) and Trending falls back to its empty state
Fix: if the mute list arrives after the feed has rendered (login), anything already on screen from muted accounts is removed at that point
Fix: unmuting refreshes the feed so their content comes back; on a video or live page it just toasts instead of restarting playback
Fix: the Up Next autoplay card is dropped when its author is muted
Fix: muting an account that was already on the list still clears their cards (the early return used to skip the UI update)

## v2.7.40 - 2026-12-02

Add: settings sync is now end-to-end encrypted — a self-encrypted NIP-78 event (kind 30078, d="plebs-settings") replaces the plaintext one, using NIP-44 via your signer (NIP-04 fallback, local key / NIP-07 / NIP-46 all supported)
Add: settings merge across devices by timestamp, so the newest change wins instead of a blind overwrite; a fresh browser adopts the encrypted copy on login
Add: legacy plaintext settings events are read once and re-published encrypted
Add: "Sync across devices" toggle with a live status line ("Synced · encrypted (NIP-44) · 2 min ago") and a Sync now button
Add: settings are read/written on a stable relay set (defaults + current read relays + WoT + publish-only) so sync survives switching to WoT or NIP-65 relays
Fix: "Sync across devices" off now means no relay traffic at all — everything stays in the local cache
Fix: notification settings were written to a mismatched localStorage key (plebs_settings)
Fix: "Reset to defaults" stamps a new sync timestamp so other devices adopt the reset
Fix: the last-seen notification marker stays per device instead of syncing
Fix: public/nostr.js and public/vendor/nostrify.js were committed as text files containing their link paths, so the built site shipped an 11-byte script and failed with "PlebsNostr is not defined"

## v2.7.39 - 2026-12-02

Add: Nostr networking moved to Team Soapbox's Nostrify (`NPool`/`NRelay1`) with vendored bundle, automatic reconnect/resubscribe and per-relay publish OKs
Fix: video, live and profile queries now merge every relay instead of stopping after the first two replies, so slow relays no longer hide content
Fix: replaceable/addressable events resolve to the newest version; duplicate or stale video and live-stream cards are dropped
Fix: profiles are no longer cached as missing forever after one relay miss; misses retry after five minutes
Fix: trending and live discovery include standard NIP-71/NIP-53 events from other clients, with Plebs-tagged content ranked first
Fix: liked videos, profile pages, tags and search no longer require the Plebs tag to find a video
Fix: the week view uses a seven-day time weight instead of a one-day one, so older-but-relevant videos can trend
Fix: linked legacy/NIP-71 videos are indexed once instead of rescanning the whole event cache, stabilising reaction and zap totals
Fix: publishing waits for relay OK responses instead of reporting success on socket write

## v2.7.38 - 2026-12-02

Fix: NSFW videos are blurred on their very first paint — shorts used to render sharp and only get blurred after profile validation
Fix: one NSFW detector for every view (cards, shorts, sidebar, player, live) so no view can disagree about what is marked
Fix: NSFW detection understands the usual variations — content-warning in any casing, reasons like "nudity"/"sexual"/"porn"/"adult"/"18+", a warning with no reason, and "#t nsfw" topic tags
Fix: kind-1 videos now carry an NSFW flag too, so legacy uploads are treated like NIP-71 ones
Fix: live streams use the same detector instead of blurring on any content-warning

## v2.7.37 - 2026-12-02

Add: "Use my relay list (NIP-65)" in Relay Settings — read and publish through your own kind 10002 relays
Add: settings shows how many read/write relays came from your list, and which ones
Add: events go to your write relays; relays you marked read-only are skipped
Add: the list reloads when you log in, and is dropped again on logout

## v2.7.36 - 2026-12-01

Fix: the Shorts row no longer overflows the viewport on narrow screens
PeerTube importer rebuilt as a three-step wizard (Link → Details → Review)
Fix: imported events now point at a real stream instead of the PeerTube watch page
Fix: stream discovery reads streamingPlaylists[].files (public API exposes nothing in files)
Fix: no more stripping "-fragmented" from download URLs (that URL serves HTML)
Fix: API lookups fall back to the CORS proxy for strict instances
Fix: PeerTube metadata is escaped before rendering (untrusted instance content)
Polish: one quality option per resolution, other renditions kept as fallbacks
Polish: inline validation instead of alert(), reading/detection status, retry hints
Polish: duplicate imports warn before publishing; success opens the published video
Polish: Create dialog groups "Add a video" (upload / short / PeerTube) and "Go live"
Polish: login now resumes the import or upload dialog you started
Add: direct stream URL override for instances that cannot be read automatically

## v2.7.35 - 2026-12-01

A11y: dialogs are now proper dialogs — role/aria-modal, labelled by their heading
A11y: Escape closes the topmost dialog, Tab is trapped inside it, focus returns
Polish: watch page view count uses the pluralised helper (no more "Loading views...")
Polish: "Vibed with Shakespeare" credit in the sidebar footer
Docs: "Edit with Shakespeare" badge and cloud editing link in the README

## v2.7.34 - 2026-12-01

Polish: compact single-row mobile header with collapsible search
Polish: 44px tap targets for header controls and sidebar footer links
Polish: pluralised view counts ("1 view" vs "12 views")
Polish: consistent dashed empty states instead of bare text
Polish: keyboard focus rings now use :focus-visible
Fix: icon-only header buttons lost their accessible names on mobile
Fix: relay reconnect now backs off exponentially and gives up quietly

## v2.7.33 - 2026-01-20

Hotfix: removed nostr.media

## v2.7.32 - 2025-12-20

Hotfix: removed dead nostr.band relay
Hotfix: added 24242.io blossom host

## v2.7.31 - 2025-12-20

Hotfix: skeleton count incorrect

## v2.7.30 - 2025-12-20

Hotfix: broken gif preview generation
Hotfix: trending section glitch
Hotfix: made description field optional

## v2.7.29 - 2025-12-20

Hotfix: switched gif preview to blob url

## v2.7.28 - 2025-12-20

Hotfix: gif generation not working for compressed video

## v2.7.27 - 2025-12-20

Hotfix: gif preview generation not working

## v2.7.26 - 2025-12-20

Hotfix: remove duplicate video cards

## v2.7.25 - 2025-12-20

Hotfix: use native camera on ios/android for recording shorts

## v2.7.24 - 2025-12-20

Hotfix: detect ios safari for shorts recording

## v2.7.23 - 2025-12-20

Hotfix: shorts recording in mp4

## v2.7.22 - 2025-12-20

Hotfix: audio not captured during create short recording

## v2.7.21 - 2025-12-20

Hotfix: short camera recording not cropping properly

## v2.7.20 - 2025-12-20

Hotfix: orientation issue when recording short video

## v2.7.19 - 2025-12-20

Hotfix: bug with camera switch on create short

## v2.7.18 - 2025-12-19

Hotfix: option to switch cameras on mobile for creating short
Hotfix: convert camera recorded video to MP4
Hotfix: changed kind 1 event structure

## v2.7.17 - 2025-12-19

Hotfix: improved grid on mobile/tablet/desktop#

# v2.7.16 - 2025-12-19

Hotfix: trending carousel loading improvement
Hotfix: further translated sections
Hotfix: added nostr address at signup

## v2.7.15 - 2025-12-19

Hotfix: video card previews load faster
Hotfix: further translated sections

## v2.7.14 - 2025-12-19

Hotfix: further translated sections

## v2.7.13 - 2025-12-18

Hotfix: preview generation not working on ios/safari on upload
Hotfix: broken translation text
Hotfix: notification modal not loading

## v2.7.12 - 2025-12-18

New: complete refactor and redesign
New: show following list
New: show watched history
New: disable warning popups from settings
New: mute and reporting features
New: zaps in comments
New: edit profile
New: real watched view count on videos
New: content filter packs
New: live and shorts videos
New: draft save videos before publishing
New: multiple language support
New: analytics dashboard
Hotfix: light/dark mode bugs
Hotfix: improved loading of all pages

## v1.7.12 - 2025-08-15

Hotfix: tag normalization

## v1.7.11 - 2025-08-13

Hotfix: changed wallet

## v1.7.10 - 2025-08-13

Hotfix: broken boost ln invoice generation

## v1.7.9 - 2025-08-13

Hotfix: accidental removal of tags

## v1.7.8 - 2025-08-08

New: increased max "upload size" to 5GB and added client-side compression

## v1.6.8 - 2025-08-01

Hotfix: boosted videos not properly showing

## v1.6.7 - 2025-08-01

Hotfix: locked down how likes/dislikes are counted from bot attacks

## v1.6.6 - 2025-07-30

Hotfix: where video/thumbnail upload fails with all servers but still publishes post

## v1.6.5 - 2025-07-16

Hotfix: improved switch to WOT relays

## v1.6.4 - 2025-07-16

- New: boost videos using zaps to help them trend

## v1.5.4 - 2025-07-16

- New: see which blossom servers the video was uploaded to
- Hotfix: improved websocket connection handling
- Hotfix: ajaxified comments
- Hotfix: corrected login check

## v1.4.4 - 2025-07-08

- New: custom login method handling
- Other bug fixes and optimizations

## v1.3.4 - 2025-07-07

- New: support for WOT relays
- New: support for NostrMedia.com blossom server
- New: support for custom blossom servers
- Other bug fixes and optimizations

## v1.2.4 - 2025-07-05

- Hotfix: bugs and optimizations

## v1.2.3 - 2025-07-04

- New: download button
- New: custom comment with threading and reaction
- Hotfix: notifications view improvement
- Hotfix: removed kinds 21 and 34235

## v1.1.3 - 2025-07-03

- Hotfix: altered the way new accounts flagged

## v1.1.2 - 2025-07-03

- New: added liked videos page
- New: added notifications
- New: supports kinds 1 and 21 and 34235

## v1.0.2 - 2025-07-01

- New: added carousel to trending

## v1.0.1 - 2025-07-01

- Hotfix: correct issue causing potential lag on video load

## v1.0.0 - 2025-07-01

- Initial release