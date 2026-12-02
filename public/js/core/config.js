/**
 * Shared constants: relays, event kinds, storage keys, limits and data tables.
 *
 * Pure data only. Mutable runtime state (caches, session values) stays with
 * the app store; helpers that act on these values live in their features.
 */

export const MAX_RELAY_RECONNECT_ATTEMPTS = 6;

export const AUTO_PLAY_COUNTDOWN_SECONDS = 5;

export const IMAGE_CACHE_MAX_SIZE = 100 * 1024 * 1024;

export const IMAGE_CACHE_MAX_ENTRIES = 500;

export const ADMIN_PUBKEY = 'd49a9023a21dba1b3c8306ca369bf3243d8b44b8f0b6d1196607f7b0990fa8df';

export const ADMIN_BLOCKLIST_KIND = 30000;

export const ADMIN_BLOCKLIST_D_TAG = 'plebs-blocklist';

export const ADMIN_BLOCKLIST_CACHE_KEY = 'plebsAdminBlocklistCache';

export const AUTHOR_STATS_CACHE_TTL = 5 * 60 * 1000;

export const STORAGE_KEYS = {
    privateKey: 'plebsPrivateKey',
    publicKey: 'plebsPublicKey',
    profile: 'plebsProfile',
    loginMethod: 'plebsLoginMethod',
    relays: 'plebsRelays',
    bunkerURL: 'plebsBunkerURL',
    nip46Secret: 'plebsNip46Secret',
    lastNotificationView: 'plebsLastNotificationView'
};

export const BLOSSOM_SERVERS = [
    'https://blossom.primal.net',
    'https://blossom.band',
    'https://24242.io'
];

export const PREMIUM_BLOSSOM_SERVER = 'https://nostrmedia.com';

export const APP_RELAY_URLS = [
    'wss://relay.damus.io',
    'wss://relay.coinos.io',
    'wss://nos.lol',
    'wss://relay.primal.net'
];

export const RELAY_URLS = [...APP_RELAY_URLS];

export const NIP65_RELAY_LIST_KIND = 10002;

export const NIP65_FETCH_TIMEOUT = 10000;

export const WOT_RELAY_URLS = [
    'wss://wot.utxo.one',
    'wss://nostrelites.org',
    'wss://wot.nostr.party',
    'wss://wot.nostr.net'
];

export const PUBLISH_ONLY_RELAYS = [
    'wss://sendit.nosflare.com'
];

export const NIP71_VIDEO_KIND = 34235;

export const NIP71_SHORT_KIND = 34236;

export const NIP71_VIDEO_KIND_LEGACY = 21;

export const NIP71_SHORT_KIND_LEGACY = 22;

export const ALL_VIDEO_KINDS = [1, NIP71_VIDEO_KIND, NIP71_SHORT_KIND, NIP71_VIDEO_KIND_LEGACY, NIP71_SHORT_KIND_LEGACY];

export const NIP53_LIVE_EVENT_KIND = 30311;

export const NIP53_LIVE_CHAT_KIND = 1311;

export const ALL_CONTENT_KINDS = [...ALL_VIDEO_KINDS, NIP53_LIVE_EVENT_KIND];

export const PLEBS_VIDEO_TAG = 'pv69420';

export const PLEBS_PRIORITY = 1.2;

export const NSFW_WARNING_KEYWORDS = [
    'nsfw', 'nsfl', 'porn', 'xxx', 'nude', 'naked',
    'sex', 'explicit', 'adult', '18+', 'onlyfans'
];

export const SAFE_WARNING_KEYWORDS = [
    'violence', 'gore', 'blood', 'death', 'spoiler', 'flashing',
    'loud', 'disturbing', 'politics', 'spam', 'scam', 'drug'
];

export const NSFW_TOPIC_TAGS = ['nsfw', 'nsfl', 'porn', 'xxx', 'adult', 'nudity'];

export const DRAFTS_STORAGE_KEY = 'plebsVideoDrafts';

export const MIN_POW_DIFFICULTY = 16;

export const VIEW_TRACKING_APP_ID = 'plebs/video-views';

export const LIVE_VIEWER_TRACKING_APP_ID = 'plebs/live-viewers';

export const VIEW_EVENT_KIND = 30078;

export const LIVE_VIEWER_TIMEOUT = 5 * 60;

export const LIVE_VIEWER_UPDATE_INTERVAL = 4 * 60 * 1000;

export const VIEW_CACHE_TTL = 5 * 60 * 1000;

export const FILTER_PACK_ICONS = {
    // No/prohibited symbol - hate not allowed
    racism: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8 0-1.85.63-3.55 1.69-4.9L16.9 18.31C15.55 19.37 13.85 20 12 20zm6.31-3.1L7.1 5.69C8.45 4.63 10.15 4 12 4c4.42 0 8 3.58 8 8 0 1.85-.63 3.55-1.69 4.9z"/></svg>',
    // Eye with slash - hidden/adult content
    sexualExplicit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>',
    // Warning triangle - danger/violence
    violence: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>',
    // Pill/capsule - drugs
    drugs: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 8H5c-2.21 0-4 1.79-4 4s1.79 4 4 4h14c2.21 0 4-1.79 4-4s-1.79-4-4-4zM5 14c-1.1 0-2-.9-2-2s.9-2 2-2h6v4H5z"/></svg>',
    // Email warning - spam
    spam: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>',
    // Capitol/government building - politics
    politics: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L3 8v2h2v8H3v2h18v-2h-2v-8h2V8l-9-6zM7 18v-8h2v8H7zm4 0v-8h2v8h-2zm4 0v-8h2v8h-2z"/></svg>',
    // Chat bubble with asterisks - profanity/censored
    profanity: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-9 11H9V7h2v6zm4 0h-2V7h2v6z"/></svg>',
    // Coin with C symbol (like Bitcoin ₿ but C) - cryptocurrency
    crypto: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.8-1.1-2-1.5-3-1.5-2.2 0-4 1.8-4 4s1.8 4 4 4c1 0 2.2-.4 3-1.5"/><line x1="12" y1="5" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="19"/></svg>'
};

export const FILTER_PACKS = {
    racism: {
        nameKey: 'filter.racism',
        descKey: 'filter.racismDesc',
        icon: FILTER_PACK_ICONS.racism,
        keywords: [
            'nigger', 'nigga', 'n1gger', 'n1gga', 'nigg3r', 'nig nog', 'spic', 'sp1c', 'wetback', 'beaner',
            'chink', 'ch1nk', 'gook', 'g00k', 'zipperhead', 'slant eye', 'kike', 'k1ke', 'kyke', 'heeb',
            'raghead', 'towelhead', 'sand nigger', 'camel jockey', 'paki', 'curry muncher', 'dot head',
            'cracker', 'honky', 'white trash', 'redneck trash', 'coon', 'c00n', 'darkie', 'jungle bunny',
            'porch monkey', 'moon cricket', 'tar baby', 'negro', 'colored people', 'redskin', 'injun',
            'prairie nigger', 'wagon burner', 'squaw', 'wop', 'dago', 'guinea', 'greaseball', 'polack',
            'mick', 'paddy', 'white power', 'heil hitler', '1488', 'gas the', 'race war', 'ethnic cleansing',
            'white genocide', 'great replacement', 'jew world order', 'zog', 'dindu', 'we wuz', 'jogger',
            'despite being 13', 'crime statistics'
        ]
    },
    sexualExplicit: {
        nameKey: 'filter.sexualExplicit',
        descKey: 'filter.sexualExplicitDesc',
        icon: FILTER_PACK_ICONS.sexualExplicit,
        keywords: [
            'porn', 'p0rn', 'pron', 'xxx', 'xxxx', 'hardcore sex', 'anal sex', 'blowjob', 'blow job',
            'handjob', 'hand job', 'cumshot', 'cum shot', 'facial cumshot', 'creampie', 'cream pie',
            'gangbang', 'gang bang', 'bukkake', 'deepthroat', 'deep throat', 'milf', 'm1lf', 'dilf',
            'pussy', 'p*ssy', 'cock', 'c0ck', 'dick pic', 'd1ck', 'tits', 't1ts',
            'boobs', 'b00bs', 'naked', 'nude', 'nudes', 'onlyfans', 'only fans', 'fansly', 'chaturbate',
            'pornhub', 'xvideos', 'xhamster', 'brazzers', 'bangbros', 'realitykings', 'naughtyamerica',
            'hentai', 'h3ntai', 'rule34', 'rule 34', 'r34', 'ecchi', 'ahegao', 'futanari', 'futa',
            'masturbat', 'masterbat', 'jerk off', 'jack off', 'fap', 'orgasm', '0rgasm', 'ejaculat',
            'squirt', 'fetish', 'bondage', 'bdsm', 'dominatrix', 'femdom', 'pegging', 'cuckold',
            'swinger', 'threesome', 'foursome', 'orgy', '0rgy', 'sex tape', 'sextape', 'leaked nudes',
            'nip slip', 'upskirt', 'downblouse', 'camgirl', 'cam girl', 'stripper', 'escort',
            'prostitut', 'hooker', 'whore', 'wh0re', 'slut', 'sl*t', 'lolita', 'loli', 'cuck', 'cuckold', 'cucking'
        ]
    },
    violence: {
        nameKey: 'filter.violence',
        descKey: 'filter.violenceDesc',
        icon: FILTER_PACK_ICONS.violence,
        keywords: [
            'gore', 'g0re', 'gory', 'beheading', 'decapitat', 'dismember', 'mutilat', 'disembowel',
            'execution video', 'snuff', 'snuff film', 'real death', 'actual death', 'watch him die',
            'watch her die', 'brutal murder', 'torture video', 't0rture', 'cartel video', 'cartel execution',
            'isis execution', 'terrorist execution', 'mass shooting', 'school shooting', 'shoot up',
            'bomb threat', 'kill everyone', 'murder everyone', 'massacre', 'bloodbath', 'blood bath',
            'self harm', 'self-harm', 'cutting myself', 'slit wrist', 'suicide video', 'kms', 'kys',
            'kill myself', 'kill yourself', 'neck rope', 'an hero', 'livestream shooting',
            'manifesto', 'going postal', 'rampage'
        ]
    },
    drugs: {
        nameKey: 'filter.drugs',
        descKey: 'filter.drugsDesc',
        icon: FILTER_PACK_ICONS.drugs,
        keywords: [
            'cocaine', 'c0caine', 'coke dealer', 'crack cocaine', 'heroin', 'her0in', 'h3roin',
            'fentanyl', 'fent', 'meth', 'm3th', 'methamphetamine', 'crystal meth', 'ice drug',
            'mdma', 'ecstasy', 'molly drug', 'lsd', 'acid trip', 'shrooms', 'magic mushrooms',
            'psilocybin', 'dmt', 'ayahuasca', 'ketamine', 'k hole', 'pcp', 'angel dust',
            'xanax', 'xans', 'bars drug', 'percocet', 'percs', 'oxy', 'oxycontin', 'oxycodone',
            'vicodin', 'codeine', 'lean drug', 'purple drank', 'sizzurp', 'drug dealer',
            'plug drug', 'trap house', 'cook meth', 'drug cartel', 'smuggling drugs',
            'inject heroin', 'shooting up', 'overdose', '0verdose', 'od\'d', 'nodding off'
        ]
    },
    spam: {
        nameKey: 'filter.spam',
        descKey: 'filter.spamDesc',
        icon: FILTER_PACK_ICONS.spam,
        keywords: [
            'free bitcoin', 'free btc', 'free crypto', 'double your bitcoin', 'double your btc',
            'send btc get', '2x return', '10x return', 'guaranteed profit', 'guaranteed returns',
            'investment opportunity', 'get rich quick', 'make money fast', 'passive income secret',
            'work from home scam', 'mlm opportunity', 'pyramid scheme', 'ponzi', 'rug pull',
            'pump and dump', 'to the moon', '100x gains', '1000x', 'next bitcoin', 'next ethereum',
            'presale token', 'airdrop claim', 'claim your tokens', 'connect wallet', 'mint now',
            'limited spots', 'act now', 'dm for details', 'dm me for', 'link in bio', 'check bio',
            'follow for follow', 'f4f', 'sub4sub', 'like4like', 'giveaway winner', 'you won',
            'congratulations you', 'claim your prize', 'click here now', 'sign up now',
            'telegram group', 'join our discord', 'whatsapp group', 'hot singles', 'date tonight',
            'viagra', 'v1agra', 'cialis', 'c1alis', 'weight loss', 'diet pill', 'enhancement pill'
        ]
    },
    crypto: {
        nameKey: 'filter.crypto',
        descKey: 'filter.cryptoDesc',
        icon: FILTER_PACK_ICONS.crypto,
        keywords: [
            'bitcoin', 'btc', 'ethereum', 'eth', 'crypto', 'cryptocurrency', 'altcoin', 'altcoins',
            'blockchain', 'defi', 'nft', 'nfts', 'web3', 'hodl', 'hodling', 'fomo', 'fud',
            'bullish', 'bearish', 'mooning', 'lambo', 'wen lambo', 'wagmi', 'ngmi',
            'diamond hands', 'paper hands', 'whale', 'whales', 'pump', 'dump', 'dyor',
            'shill', 'shilling', 'shitcoin', 'memecoin', 'meme coin', 'dogecoin', 'doge',
            'shiba', 'shib', 'pepe coin', 'solana', 'sol', 'cardano', 'ada', 'xrp', 'ripple',
            'binance', 'bnb', 'coinbase', 'kraken', 'kucoin', 'ftx', 'dex', 'cex',
            'staking', 'yield farming', 'liquidity pool', 'airdrop', 'ico', 'ido', 'ieo',
            'token sale', 'presale', 'whitelist', 'mint', 'minting', 'gas fee', 'gas fees',
            'metamask', 'wallet connect', 'seed phrase', 'private key', 'cold wallet', 'hot wallet',
            'ledger', 'trezor', 'uniswap', 'pancakeswap', 'opensea', 'rarible',
            'trading signal', 'buy signal', 'sell signal', 'technical analysis', 'ta',
            'market cap', 'mcap', 'volume', 'candle', 'candlestick', 'resistance', 'support',
            'breakout', 'breakdown', 'rsi', 'macd', 'fibonacci', 'elliot wave'
        ]
    },
    politics: {
        nameKey: 'filter.politics',
        descKey: 'filter.politicsDesc',
        icon: FILTER_PACK_ICONS.politics,
        keywords: [
            'maga', 'make america great', 'trump', 'biden', 'lets go brandon', 'fjb',
            'trump supporter', 'biden supporter', 'libtard', 'l1btard', 'conservatard', 'republicunt',
            'demonrat', 'demoncrat', 'republikkkan', 'snowflake lib', 'triggered lib', 'own the libs',
            'woke mob', 'cancel culture', 'sjw', 'social justice warrior', 'antifa', 'ant1fa',
            'proud boys', 'proud boy', 'qanon', 'q anon', 'deep state', 'globalist', 'nwo',
            'new world order', 'great reset', 'build back better', 'stolen election', 'stop the steal',
            'election fraud', 'voter fraud', 'dominion machines', 'rigged election', 'plandemic',
            'scamdemic', 'covid hoax', 'vaccine injury', 'vaxxed', 'antivaxx', 'anti-vaxx',
            'big pharma', 'bill gates microchip', 'george soros', 'koch brothers', 'mainstream media',
            'fake news media', 'lamestream', 'sheeple', 'wake up sheeple'
        ]
    },
    profanity: {
        nameKey: 'filter.profanity',
        descKey: 'filter.profanityDesc',
        icon: FILTER_PACK_ICONS.profanity,
        keywords: [
            'fuck', 'f*ck', 'fuk', 'fck', 'f u c k', 'fucking', 'fuckin', 'fucker', 'motherfuck',
            'motherfucker', 'mf', 'mfer', 'shit', 'sh1t', 'sh*t', 'bullshit', 'bullsh1t', 'horseshit',
            'shithead', 'shitface', 'asshole', 'assh0le', 'a**hole', 'ass hole', 'arsehole', 'arse',
            'bitch', 'b1tch', 'b*tch', 'bitches', 'son of a bitch', 'bastard', 'b4stard', 'dumbass',
            'dumb ass', 'jackass', 'jack ass', 'dipshit', 'dip shit', 'douchebag', 'douche bag',
            'douche', 'd-bag', 'scumbag', 'scum bag', 'piss off', 'pissed off', 'damn', 'goddamn',
            'god damn', 'bloody hell', 'bollocks', 'wanker', 'twat', 'bellend', 'cunt'
        ]
    }
};

export const NIP78_APP_DATA_KIND = 30078;

export const DRAFT_APP_IDENTIFIER = 'plebs/video-draft';

export const NOSTRCHECK_API = 'https://nostrcheck.me/api/v2';

export const SETTINGS_SYNC_KIND = 30078;

export const SETTINGS_SYNC_D_TAG = 'plebs-settings';

export const SETTINGS_SYNC_VERSION = 2;

export const SETTINGS_STORAGE_KEY = 'plebsSettings';

export const SETTINGS_UPDATED_AT_KEY = 'plebsSettingsUpdatedAt';

export const SETTINGS_LEGACY_STORAGE_KEY = 'plebs_settings';

export const SETTINGS_SYNC_QUERY_TIMEOUT = 2500;

export const SYNCED_SETTING_KEYS = [
    'useWotRelays',
    'useNip65Relays',
    'usePremiumBlossom',
    'customBlossomServers',
    'saveToNostr',
    'showNSFWWarnings',
    'showCommunityWarnings',
    'showFollowsReportWarnings',
    'enabledFilterPacks',
    'customKeywordFilter',
    'notifications',
    'theme'
];

export const DIALOG_CLASSES = [
    'modal',
    'notifications-modal',
    'nsfw-modal',
    'ratioed-modal',
    'report-modal',
    'share-modal',
    'confirm-modal'
];

export const DIALOG_SELECTOR = DIALOG_CLASSES.map(name => `.${name}`).join(', ');

export const DIALOG_ACTIVE_SELECTOR = DIALOG_CLASSES.map(name => `.${name}.active`).join(', ');

export const WATCH_HISTORY_KEY = 'plebs_watch_history';

export const MAX_HISTORY_ITEMS = 200;

export const WATCH_HISTORY_APP_IDENTIFIER = 'plebs/watch-history';

export const RECOMMENDATION_THRESHOLD = 3;

export const RECOMMENDATION_CACHE_KEY = 'plebs_recommendation_cache';

export const RECOMMENDATION_CACHE_DURATION = 5 * 60 * 1000;

export const PROFILE_MISS_TTL = 5 * 60 * 1000;

export const FEATURED_TOPICS = [
    { tag: 'music', nameKey: 'nav.music', icon: '<path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>' },
    { tag: 'gaming', nameKey: 'nav.gaming', icon: '<path d="M15 7.5V2H9v5.5l3 3 3-3zM7.5 9H2v6h5.5l3-3-3-3zM9 16.5V22h6v-5.5l-3-3-3 3zM16.5 9l-3 3 3 3H22V9h-5.5z"/>' },
    { tag: 'bitcoin', nameKey: 'nav.bitcoin', icon: '<path d="M17.06 11.57c.59-.69.94-1.59.94-2.57 0-1.86-1.27-3.43-3-3.87V3h-2v2h-2V3H9v2H6v2h1c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1H6v2h3v2h2v-2h2v2h2v-2.13c2.39-.54 4-2.65 4-5.07 0-1.37-.53-2.62-1.4-3.55M10 7h4c1.1 0 2 .9 2 2s-.9 2-2 2h-4V7zm5 10h-5v-4h5c1.1 0 2 .9 2 2s-.9 2-2 2z"/>' }
];

export const MUTED_CARD_SELECTOR = '.video-card[data-pubkey], .sidebar-video-card[data-pubkey], .muted-content-placeholder[data-pubkey]';

export const REPORT_WARNING_THRESHOLD = 5;

export const INVALID_NIP05 = [
    'r2a.primal.net',
    'blossom.primal.net',
    'localhost',
    '127.0.0.1',
    'files',
    'uploads'
];

export const SHORTS_MUTE_STORAGE_KEY = 'plebsShortsMuted';
