![Plebs Logo](./images/plebs-og.png)

[![Edit with Shakespeare](https://shakespeare.diy/badge.svg)](https://shakespeare.diy/clone?url=nostr%3A%2F%2Fnpub1khf5amw8mrupe649a5mhkk3d2d8wjj06urz6kwawpftk4f68tjlstdmd3q%2Frelay.ngit.dev%2Fplebs-app)

# Plebs

**A censorship-resistant, decentralized video platform powered by the Nostr protocol**

Plebs is a decentralized video platform built on the [Nostr](https://github.com/nostr-protocol/nostr) protocol with [Blossom](https://github.com/hzrd149/blossom) storage servers. Videos are stored across multiple servers, and creators maintain full control of their content and identity through Nostr keys.

## Features

### Core Features
- **Decentralized Storage** - Videos stored across multiple Blossom servers with redundancy
- **Lightning Zaps** - Direct Bitcoin payments to creators on videos and comments
- **Nostr Integration** - Login via browser extension (NIP-07), Nostr Connect/Bunker (NIP-46), or private key
- **Comments** - Threaded discussions with reactions and zaps
- **Reactions** - Like and dislike videos
- **Search** - Find videos by title, description, or tags

### Video Features
- **Live Streams** - Watch and broadcast live content
- **Shorts** - Short-form video support
- **Video Downloads** - Download videos directly
- **Embeddable Player** - Embed videos on external websites
- **PeerTube Import** - Link a video hosted on any PeerTube instance; a three-step wizard
  reads its title, description, tags, thumbnail and qualities, then publishes a Nostr event
  that points at the original streams (no re-upload, other renditions kept as fallbacks)
- **Video Boosting** - Boost videos with zaps to help them trend
- **Draft Saving** - Save uploads as drafts and publish later
- **Client-side Compression** - Compress large videos (up to 5GB) before upload

### User Features
- **Multi-language Support** - Available in 12 languages (English, Spanish, French, German, Portuguese, Korean, Japanese, Chinese, Turkish, Russian, Arabic, Italian)
- **Watch History** - Track viewed videos with Nostr sync
- **Liked Videos** - View all your liked content in one place
- **Following Feed** - See videos from accounts you follow
- **Notifications** - Stay updated on interactions
- **Profile Editing** - Customize your profile directly in the app
- **Account Creation** - Create new Nostr accounts with guided key backup

### Moderation & Filtering
- **Mute Users** - Hide content from specific accounts
- **Report Videos** - Flag inappropriate content
- **Content Filter Packs** - Built-in filters for profanity, spam, and custom keywords
- **NSFW Filter** - Content warnings with customizable preferences
- **Community Warnings** - Automatic detection of heavily downvoted content
- **Web of Trust Relays** - Connect to WoT relays for better spam filtering

### Customization
- **Dark/Light Mode** - Choose your preferred theme
- **Custom Blossom Servers** - Add your own upload servers
- **Premium Blossom Server** - Optional NostrMedia.com integration
- **Settings Sync** - Preferences are mirrored to your relays as an end-to-end encrypted
  NIP-78 event (kind 30078, `d=plebs-settings`), so they follow your Nostr key across
  browsers and devices. Encryption uses NIP-44 via your signer (NIP-04 fallback); turn the
  toggle off and nothing leaves the browser

### Discovery
- **Trending Videos** - Popular content from today or this week with carousel
- **Tag System** - Browse by categories (Bitcoin, Nostr, Tech, etc.)
- **Real View Counts** - Actual watched views, not just loads
- **Mobile Responsive** - Works on all devices

### Nostr Implementation Details

#### Core Events
- **Kind 0**: User profiles
- **Kind 1**: Text notes (legacy video posts)
- **Kind 3**: Contact lists (following)
- **Kind 5**: Deletion requests
- **Kind 7**: Reactions (likes/dislikes)

#### Video Events (NIP-71)
- **Kind 21**: Legacy horizontal videos
- **Kind 22**: Legacy vertical videos (shorts)
- **Kind 34235**: Addressable horizontal videos
- **Kind 34236**: Addressable vertical videos (shorts)

#### Live Streaming Events (NIP-53)
- **Kind 30311**: Live stream events
- **Kind 1311**: Live chat messages

#### Zaps & Payments
- **Kind 9734**: Zap requests
- **Kind 9735**: Zap receipts

#### Other
- **Kind 10063**: User server lists (Blossom)
- **Kind 24133**: NIP-46 Nostr Connect
- **Kind 24242**: Blossom authentication
- **Kind 30078**: Application data (settings sync)

## Contributing

Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

### Local development

Plebs is a plain static site — no build step is required. Serve the project root
with any static file server and open `index.html`.

Nostr networking lives in `nostr.js` and uses Team Soapbox's
[Nostrify](https://nostrify.dev) (`NPool`/`NRelay1`) for relay pooling, reconnects,
replaceable-event resolution and publish acknowledgements. Nostrify is bundled
into `vendor/nostrify.js` so the site stays self-contained; regenerate it with
`npm run build:vendor` after changing the pinned version.

`public/` mirrors the runtime assets so that static hosts (and the Shakespeare
preview) pick up the stylesheet, scripts and images when only `index.html` is
emitted. `styles.css`, `app.js`, `nostr.js` and `peertube.js` are plain copies of
the repository-root files — always edit the root file and run
`npm run sync:public` to refresh the copies. `public/js/` mirrors the ES module
tree the same way. `public/images/` follows the same rule: refresh the copies if
the artwork changes.

`app.js` is an ES module (`<script type="module">`) and imports the modules under
`js/`. ES modules require an HTTP origin, so open the site through a static file
server rather than `file://`.

### Module layout

- `js/core/` — constants (`config`), shared mutable state (`state`), helpers (`utils`)
- `js/i18n/` — translation tables and the current-language/lookup API
- `js/media/` — client-side video compression, frame capture and GIF previews
- `js/nostr/` — transport wrappers, signer binding, NIP-13 PoW, NIP-71 video events,
  drafts and view tracking
- `js/ui/` — toast, confirmation modal, skeletons, image cache and relay status
- `js/features/` — static pages and shared moderation checks

`npm run check` runs ESLint, verifies `public/` is in sync, audits the remaining
implicit globals, then runs the unit and Playwright smoke tests.

Prefer no local setup? [Edit this project with Shakespeare](https://shakespeare.diy/clone?url=nostr%3A%2F%2Fnpub1khf5amw8mrupe649a5mhkk3d2d8wjj06urz6kwawpftk4f68tjlstdmd3q%2Frelay.ngit.dev%2Fplebs-app)
in the browser and chat your way to changes.

### nsite (NIP-5A)

The same files also publish as a Nostr site — a NIP-5A bundle with `d=plebs`
(kind 35128), addressed as `nsite://<npub>/plebs/`:

```bash
npm run build:nsite     # dist-nsite/ + dist-nsite.manifest.json
npm run preview:nsite   # http://plebs.localhost:4174, hash-checked blobs
npm run deploy:nsite    # nsyte deploy dist-nsite --fallback=/index.html
```

`tools/nsite/` copies just the files a browser needs, hashes each one, and
writes the manifest `nsyte` publishes. `public/` and the metadata files are
excluded: symlinks cannot carry a NIP-5A path tag, and nothing outside the site
belongs in a signed manifest. `.nsite/config.json` holds the relays, Blossom
servers and gateway used for publishing.


## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contact

Created by [21 Million LLC](https://nostrservices.com)
