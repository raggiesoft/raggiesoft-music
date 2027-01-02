/**
 * @license MIT
 * ============================================================================
 * src/lib/listenerVault.svelte.js — Favorites, Portable Listener Backup,
 * Cross-App Book Reader Sync & Indie Album Add-On Discovery
 * ============================================================================
 * Plain-English Overview (100-Level JavaScript & Cross-Platform Architecture):
 *   How do you move your custom playlists, favorite songs, sound presets, and
 *   exact listening spot from your phone's web browser to your MacBook and your
 *   Windows 11 desktop—without creating an account or handing data to a server?
 *
 *   This shared reactive store implements FOUR lockstep capabilities shared
 *   1:1:1 across the PWA (`music.raggiesoft.com`), macOS (`ListeningRoom`), and
 *   Windows (`ListeningRoom.exe`):
 *
 *     1. Personal Favorites (`favoriteTrackIds` & `favoriteAlbumKeys`):
 *        Tap the heart button on any song or album to pin it to your collection.
 *     2. Portable Backup File (`raggiesoft-listening-backup.json`):
 *        Exports a single clean JSON file (`schemaVersion: 1`) containing your
 *        playlists, favorites, theme palette, sound preset, crossfade preference,
 *        preferred streaming service, and last-played song position—ready to
 *        import on any Mac, Windows PC, iPad, iPhone, or browser!
 *     3. Live Companion Sync with RaggieSoft Book Reader:
 *        - Maps songs and artists to their matching Ocean View Archives novels
 *          so listeners can jump straight into the chapter behind a song.
 *        - Broadcasts live Now-Playing + synchronized lyric telemetry over both
 *          `BroadcastChannel('raggiesoft-companion-sync')` (for open browser tabs)
 *          and `window.chrome.webview` (for Windows `BookReader.exe` Named Pipes).
 *     4. Indie Album Add-On Discovery (`album-addon.json`):
 *        Discovers locally installed High-Quality & Independent Album Add-Ons
 *        from Windows `%LOCALAPPDATA%\RaggieSoft\Music\` (or lets PWA listeners
 *        import an `album-addon.json` package directly), establishing the full
 *        consumer runtime runway for **RaggieSoft Audio Studio**!
 * ============================================================================
 */

import { themeManager, THEME_PALETTES } from './theme.svelte.js';
import { dspManager, DSP_ORDER } from './dspPreference.svelte.js';
import { playlistManager } from './playlists.svelte.js';
import { verifyAppleEngineRoomPassBundle } from './appleStoreKitVerifier.js';

const FAVORITES_STORAGE_KEY = 'engine_room_favorites_v1';
const INDIE_ADDONS_STORAGE_KEY = 'engine_room_indie_addons_v1';
const ENTITLEMENTS_STORAGE_KEY = 'engine_room_entitlements_v1';
const APPLE_PAIRING_RELAY_URL =
	'https://raggiesoft.com/includes/components/apps/engine-room-pass-relay.php';

/**
 * Deluxe Edition -> Base Standard Edition parent bridge so unlocking a 2-Disc Deluxe
 * Vault (`2012-electric-color-deluxe-edition` or `2012-neon-hearts-deluxe-edition`)
 * automatically unlocks high-bitrate audio and Story Cinema on its base studio album too.
 */
const DELUXE_TO_BASE_ALBUM_BRIDGE = {
	'the-stardust-engine/2012-electric-color-deluxe-edition': 'the-stardust-engine/1987-electric-color',
	'the-stardust-engine/2012-neon-hearts-deluxe-edition': 'the-stardust-engine/1989-neon-hearts'
};

/**
 * Maps Engine Room Records artist slugs (and special story playlists/albums) to
 * their companion Ocean View Archives novel on `books.raggiesoft.com` and
 * native `raggiesoft-books://` desktop/mobile apps!
 */
const COMPANION_NOVEL_BY_ARTIST = {
	'the-stardust-engine': {
		bookSlug: 'stardust-engine',
		bookTitle: 'The Stardust Engine',
		tagline:
			"Follow Ryan, Cassidy, Holly, Evan & Tyler O'Connell from Blacksburg to the arena stage."
	},
	'fractured-prisms': {
		bookSlug: 'rachel',
		bookTitle: 'The Rachel Narrative',
		tagline: 'Explore the Ocean View Archives storyline connected to Fractured Prisms.'
	},
	'the-paper-wall': {
		bookSlug: 'luna-leo',
		bookTitle: 'Luna & Leo',
		tagline: 'Read the companion novel chapters woven around Guiding Stars and Static & Silence.'
	},
	firelight: {
		bookSlug: 'aubrie',
		bookTitle: 'The Aubrie & Zoë Narrative',
		tagline: 'Step inside the story world behind Firelight.'
	},
	'crimson-node': {
		bookSlug: 'crimson-node',
		bookTitle: 'Crimson Node',
		tagline: 'Follow Courtney, Emily, Rachel, Matt & the Crimson Node storyline.'
	},
	'mana-canvas': {
		bookSlug: 'drew',
		bookTitle: 'The Drew Narrative',
		tagline: 'Explore the Ocean View Archives chapters paired with Mana Canvas.'
	},
	'the-arctic-symphony-project': {
		bookSlug: 'ad-astra',
		bookTitle: 'Escape Velocity: Ad Astra',
		tagline: 'Journey aboard USCSS Ad Astra alongside orchestral & synth soundscapes.'
	}
};

/**
 * Resolves companion novel links (`webUrl` + `deepLinkUrl`) for any track or album.
 * Checks special album overrides first (e.g. `1996-ad-astra-single` -> `ad-astra`,
 * `2004-progress-street` John & Erin songs -> `erin`), then falls back to artist mapping.
 *
 * @param {any} trackOrAlbum
 * @returns {{ bookSlug: string, bookTitle: string, tagline: string, webUrl: string, deepLinkUrl: string } | null}
 */
export function getCompanionNovelInfo(trackOrAlbum) {
	if (!trackOrAlbum) return null;
	const artistSlug = (trackOrAlbum.artistSlug || '').toLowerCase();
	const albumSlug = (trackOrAlbum.albumSlug || trackOrAlbum.slug || '').toLowerCase();
	const titleLower = (trackOrAlbum.title || '').toLowerCase();

	if (albumSlug.includes('ad-astra') || albumSlug.includes('escape-velocity')) {
		return {
			bookSlug: 'ad-astra',
			bookTitle: 'Escape Velocity: Ad Astra',
			tagline: 'Experience the full shipboard narrative aboard U.S.S. Ad Astra.',
			webUrl: 'https://books.raggiesoft.com/ad-astra',
			deepLinkUrl: 'raggiesoft-books://ad-astra'
		};
	}

	if (artistSlug === 'the-paper-wall' && albumSlug.includes('eleventh-child')) {
		return {
			bookSlug: 'aubrie',
			bookTitle: 'The Eleventh Child (Aubrie & Zoë)',
			tagline: 'Read the two-book companion story behind The Eleventh Child.',
			webUrl: 'https://books.raggiesoft.com/aubrie',
			deepLinkUrl: 'raggiesoft-books://aubrie'
		};
	}

	if (
		artistSlug === 'the-stardust-engine' &&
		(titleLower.includes('before the distance') ||
			titleLower.includes('seconds into forever') ||
			titleLower.includes('thunder in the rain') ||
			titleLower.includes('sanctuary in the storm') ||
			titleLower === 'not her')
	) {
		return {
			bookSlug: 'erin',
			bookTitle: 'Before the Distance: The Story of John & Erin',
			tagline: 'Read the five-part CPI campus novel directly inspired by these songs.',
			webUrl: 'https://books.raggiesoft.com/erin',
			deepLinkUrl: 'raggiesoft-books://erin'
		};
	}

	const match =
		COMPANION_NOVEL_BY_ARTIST[/** @type {keyof typeof COMPANION_NOVEL_BY_ARTIST} */ (artistSlug)];
	if (!match) return null;

	return {
		...match,
		webUrl: `https://books.raggiesoft.com/${match.bookSlug}`,
		deepLinkUrl: `raggiesoft-books://${match.bookSlug}`
	};
}

class ListenerVaultManager {
	/** @type {string[]} */
	favoriteTrackIds = $state([]);

	/** @type {string[]} */
	favoriteAlbumKeys = $state([]);

	/**
	 * Installed High-Quality album keys (`artistSlug/albumSlug`) reported by
	 * Windows `ListeningRoom.exe` or macOS local library discovery.
	 * @type {string[]}
	 */
	hqAlbumKeys = $state([]);

	/**
	 * Active Studio Pass (`true` when unlocked via verified Apple Studio Pass bridge)
	 * along with its automatic subscription expiration timestamp (`studioPassExpiresAtMs`),
	 * locally verified / synced permanent album keys (`artistSlug/albumSlug`), and raw
	 * signed Apple transaction receipts (`verifiedAppleTransactions`) so backups remain portable.
	 */
	hasStudioPass = $state(false);
	studioPassExpiresAtMs = $state(0);
	/** @type {string[]} */
	unlockedAlbumKeys = $state([]);
	/** @type {string[]} */
	verifiedAppleTransactions = $state([]);

	/**
	 * Returns `true` only when `hasStudioPass` is enabled AND (if bridged from an
	 * auto-renewing Apple Studio Pass subscription) its renewal window has not expired.
	 */
	get isStudioPassActive() {
		if (!this.hasStudioPass) return false;
		if (this.studioPassExpiresAtMs > 0 && Date.now() > this.studioPassExpiresAtMs) {
			return false;
		}
		return true;
	}

	/**
	 * Human-friendly renewal date string (`"Jan 31, 2027"`) for an active bridged
	 * Apple Studio Pass subscription, or `""` when no subscription pass is active.
	 */
	get studioPassValidThroughLabel() {
		if (!this.isStudioPassActive || this.studioPassExpiresAtMs <= 0) return '';
		const realExpiryMs = Math.max(0, this.studioPassExpiresAtMs - 24 * 60 * 60 * 1000);
		return new Date(realExpiryMs).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});
	}

	/**
	 * Independent / Third-Party Album Add-Ons (`album-addon.json`) discovered from
	 * desktop `%LOCALAPPDATA%\RaggieSoft\Music\` or imported locally in the PWA.
	 * @type {Array<any>}
	 */
	indieAlbums = $state([]);

	isDesktopHost = $state(false);
	initialized = $state(false);

	/** @type {BroadcastChannel | null} */
	_companionChannel = null;

	/**
	 * Hydrates favorites, imported Indie Album Add-Ons, desktop WebView2 bridges,
	 * and the cross-tab Book Reader `BroadcastChannel`.
	 */
	init() {
		if (typeof window === 'undefined') return;

		// 1. Load saved favorites
		try {
			const rawFavs = localStorage.getItem(FAVORITES_STORAGE_KEY);
			if (rawFavs) {
				const parsed = JSON.parse(rawFavs);
				if (Array.isArray(parsed?.tracks)) {
					this.favoriteTrackIds = parsed.tracks.filter(
						(/** @type {any} */ x) => typeof x === 'string'
					);
				}
				if (Array.isArray(parsed?.albums)) {
					this.favoriteAlbumKeys = parsed.albums.filter(
						(/** @type {any} */ x) => typeof x === 'string'
					);
				}
			}
		} catch {
			// Ignore storage restrictions
		}

		// 2. Load user-imported Indie Album Add-Ons (`album-addon.json`)
		try {
			const rawIndie = localStorage.getItem(INDIE_ADDONS_STORAGE_KEY);
			if (rawIndie) {
				const parsedIndie = JSON.parse(rawIndie);
				if (Array.isArray(parsedIndie)) {
					this.indieAlbums = parsedIndie;
				}
			}
		} catch {
			// Ignore storage restrictions
		}

		// 2B. Load verified local / synced Studio Pass & Album Vault entitlements
		try {
			const rawEnt = localStorage.getItem(ENTITLEMENTS_STORAGE_KEY);
			if (rawEnt) {
				const parsedEnt = JSON.parse(rawEnt);
				const savedExpiry = Number(parsedEnt?.studioPassExpiresAtMs) || 0;
				const expired = savedExpiry > 0 && Date.now() > savedExpiry;
				this.studioPassExpiresAtMs = expired ? 0 : savedExpiry;
				this.hasStudioPass = expired ? false : Boolean(parsedEnt?.hasStudioPass);
				if (Array.isArray(parsedEnt?.unlockedAlbumKeys)) {
					this.unlockedAlbumKeys = parsedEnt.unlockedAlbumKeys
						.filter((/** @type {any} */ x) => typeof x === 'string')
						.map((/** @type {string} */ x) => x.toLowerCase());
				}
				if (Array.isArray(parsedEnt?.verifiedAppleTransactions)) {
					this.verifiedAppleTransactions = parsedEnt.verifiedAppleTransactions.filter(
						(/** @type {any} */ x) => typeof x === 'string'
					);
				}
			}
		} catch {
			// Ignore storage restrictions
		}

		// 3. Open `BroadcastChannel` so open `books.raggiesoft.com` browser tabs can
		//    display live Now-Playing song titles and synchronized lyrics!
		if ('BroadcastChannel' in window) {
			try {
				this._companionChannel = new BroadcastChannel('raggiesoft-companion-sync');
			} catch {
				this._companionChannel = null;
			}
		}

		// 4. Detect Windows `ListeningRoom.exe` (`WebView2`) host & fetch HQ / Indie albums
		const winAny = /** @type {any} */ (window);
		this.isDesktopHost = Boolean(
			winAny.chrome?.webview || window.location.hostname === 'music.raggiesoft.app'
		);

		if (this.isDesktopHost) {
			this.refreshDesktopHostAlbums();
			const onHostAlbumUpdate = (/** @type {any} */ event) => {
				const data = event?.data;
				if (!data || typeof data !== 'object') return;
				if (data.type === 'HQ_ALBUMS_UPDATED' && Array.isArray(data.hqAlbums)) {
					this.hqAlbumKeys = data.hqAlbums.map((/** @type {any} */ k) => String(k).toLowerCase());
				}
				if (data.type === 'INDIE_ALBUMS_UPDATED' && Array.isArray(data.indieAlbums)) {
					this.mergeDesktopIndieAlbums(data.indieAlbums);
				}
			};
			window.addEventListener('message', onHostAlbumUpdate);
			if (winAny.chrome?.webview && typeof winAny.chrome.webview.addEventListener === 'function') {
				winAny.chrome.webview.addEventListener('message', onHostAlbumUpdate);
			}
		}

		this.initialized = true;
	}

	/**
	 * Queries Windows `ListeningRoom.exe`'s virtual `/__desktop/api/*` endpoints
	 * for installed High-Quality and Indie Add-On albums.
	 */
	async refreshDesktopHostAlbums() {
		if (typeof window === 'undefined') return;
		try {
			const hqRes = await fetch('/__desktop/api/hq-albums');
			if (hqRes.ok) {
				const hqJson = await hqRes.json();
				if (Array.isArray(hqJson?.hqAlbums)) {
					this.hqAlbumKeys = hqJson.hqAlbums.map((/** @type {any} */ k) => String(k).toLowerCase());
				}
			}
		} catch {
			// Ignore when running in standard browser
		}

		try {
			const indieRes = await fetch('/__desktop/api/indie-albums');
			if (indieRes.ok) {
				const indieJson = await indieRes.json();
				if (Array.isArray(indieJson?.albums)) {
					this.mergeDesktopIndieAlbums(indieJson.albums);
				}
			}
		} catch {
			// Ignore when running in standard browser
		}

		// Restore any roaming Apple Engine Room Pass saved in Windows `%APPDATA%\RaggieSoft\RaggieSoft Engine Room`
		try {
			const passRes = await fetch('/__desktop/api/apple-pass');
			if (passRes.ok) {
				const passJson = await passRes.json();
				if (
					Array.isArray(passJson?.signedTransactions) &&
					passJson.signedTransactions.length > 0 &&
					this.verifiedAppleTransactions.length === 0
				) {
					const { allAlbums } = await import('./data/musicData.js');
					await this.importAppleEngineRoomPassJson(JSON.stringify(passJson), allAlbums);
				}
			}
		} catch {
			// Ignore when running in standard browser
		}
	}

	/**
	 * Merges desktop-discovered Indie Add-On albums with any browser-imported ones.
	 * @param {Array<any>} desktopList
	 */
	mergeDesktopIndieAlbums(desktopList) {
		const localOnly = this.indieAlbums.filter((a) => a.source !== 'desktop');
		const normalizedDesktop = desktopList.map((a) => ({
			...a,
			source: 'desktop'
		}));
		this.indieAlbums = [...normalizedDesktop, ...localOnly];
	}

	/**
	 * Persists `favoriteTrackIds` and `favoriteAlbumKeys` to `localStorage`.
	 */
	saveFavorites() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(
				FAVORITES_STORAGE_KEY,
				JSON.stringify({
					tracks: this.favoriteTrackIds,
					albums: this.favoriteAlbumKeys
				})
			);
		} catch {
			// Ignore
		}
	}

	/**
	 * Checks whether a track ID is marked as a Favorite.
	 * @param {string} trackId
	 */
	isTrackFavorite(trackId) {
		if (!trackId) return false;
		return this.favoriteTrackIds.includes(trackId);
	}

	/**
	 * Toggles Favorite status on a track ID.
	 * @param {string} trackId
	 */
	toggleFavoriteTrack(trackId) {
		if (!trackId) return;
		if (this.favoriteTrackIds.includes(trackId)) {
			this.favoriteTrackIds = this.favoriteTrackIds.filter((id) => id !== trackId);
		} else {
			this.favoriteTrackIds = [trackId, ...this.favoriteTrackIds];
		}
		this.saveFavorites();
	}

	/**
	 * Checks whether an album (`artistSlug/albumSlug`) is marked as a Favorite.
	 * @param {string} artistSlug
	 * @param {string} albumSlug
	 */
	isAlbumFavorite(artistSlug, albumSlug) {
		const key = `${(artistSlug || '').toLowerCase()}/${(albumSlug || '').toLowerCase()}`;
		return this.favoriteAlbumKeys.includes(key);
	}

	/**
	 * Toggles Favorite status on an album (`artistSlug/albumSlug`).
	 * @param {string} artistSlug
	 * @param {string} albumSlug
	 */
	toggleFavoriteAlbum(artistSlug, albumSlug) {
		const key = `${(artistSlug || '').toLowerCase()}/${(albumSlug || '').toLowerCase()}`;
		if (!artistSlug || !albumSlug) return;
		if (this.favoriteAlbumKeys.includes(key)) {
			this.favoriteAlbumKeys = this.favoriteAlbumKeys.filter((k) => k !== key);
		} else {
			this.favoriteAlbumKeys = [key, ...this.favoriteAlbumKeys];
		}
		this.saveFavorites();
	}

	/**
	 * Checks whether High-Quality Studio Audio is installed locally for an album.
	 * @param {string} artistSlug
	 * @param {string} albumSlug
	 */
	isHighQualityInstalled(artistSlug, albumSlug) {
		const key = `${(artistSlug || '').toLowerCase()}/${(albumSlug || '').toLowerCase()}`;
		return this.hqAlbumKeys.includes(key) || this.unlockedAlbumKeys.includes(key);
	}

	/**
	 * Persists `hasStudioPass`, `studioPassExpiresAtMs`, `unlockedAlbumKeys`, and
	 * `verifiedAppleTransactions` to `localStorage` (and mirrors verified Apple Pass
	 * tokens to Windows `ListeningRoom.exe` roaming storage when running in desktop host mode).
	 */
	persistEntitlements() {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(
				ENTITLEMENTS_STORAGE_KEY,
				JSON.stringify({
					hasStudioPass: this.isStudioPassActive,
					studioPassExpiresAtMs: this.isStudioPassActive ? this.studioPassExpiresAtMs : 0,
					unlockedAlbumKeys: this.unlockedAlbumKeys,
					verifiedAppleTransactions: this.verifiedAppleTransactions
				})
			);
		} catch {
			// Ignore storage limits
		}

		if (this.isDesktopHost) {
			void fetch('/__desktop/api/apple-pass', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					schemaVersion: 1,
					bundleId: 'com.raggiesoft.EngineRoom',
					signedTransactions: this.verifiedAppleTransactions,
					updatedAt: new Date().toISOString()
				})
			}).catch(() => {
				// Ignore when host endpoint is unavailable
			});
		}
	}

	/**
	 * Returns `true` when the listener holds at least one unlocked Studio Album or an active Studio Pass.
	 */
	hasAnyStudioEntitlement() {
		return (
			this.isStudioPassActive ||
			this.hqAlbumKeys.length > 0 ||
			this.unlockedAlbumKeys.length > 0
		);
	}

	/**
	 * Evaluates whether `artistSlug/albumSlug` is unlocked for `320 kbps` High-Quality MP3,
	 * `Apple Lossless (.m4a)`, and `Story Cinema™` (via Studio Pass, Windows local HQ pack,
	 * verified Harper Vault `.zip`, or verified Apple Engine Room Pass / QR pairing).
	 * Base free tier (`false`) streams `128 kbps` MP3 and keeps `128 kbps` `.zip` downloads free under CC BY-SA 4.0.
	 *
	 * @param {string} [artistSlug]
	 * @param {string} [albumSlug]
	 * @returns {boolean}
	 */
	hasHighQualityEntitlement(artistSlug = '', albumSlug = '') {
		if (this.isStudioPassActive) return true;
		const a = String(artistSlug || '').trim().toLowerCase();
		const b = String(albumSlug || '').trim().toLowerCase();
		if (!a || !b) return false;
		const key = `${a}/${b}`;
		if (this.hqAlbumKeys.includes(key) || this.unlockedAlbumKeys.includes(key)) {
			return true;
		}
		// Check if the listener owns the 2-Disc Deluxe Edition that includes this base album
		for (const [deluxeKey, baseKey] of Object.entries(DELUXE_TO_BASE_ALBUM_BRIDGE)) {
			if (
				baseKey === key &&
				(this.hqAlbumKeys.includes(deluxeKey) || this.unlockedAlbumKeys.includes(deluxeKey))
			) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Story Cinema™ availability on the Web PWA (`music.raggiesoft.com`) and Windows
	 * desktop app (`ListeningRoom.exe`):
	 *   While paid commercial storefronts are not active yet, Story Cinema™ presentations
	 *   and multi-chapter Feature Shows remain open for all visitors out of the box
	 *   (whereas `hasHighQualityEntitlement` continues governing 320 kbps / Lossless audio).
	 *
	 * @param {string} [_artistSlug]
	 * @param {string} [_albumSlug]
	 * @returns {boolean}
	 */
	hasStoryCinemaEntitlement(_artistSlug = '', _albumSlug = '') {
		return true;
	}

	/**
	 * Cryptographically verifies an `.engineroom-pass` JSON string (exported from
	 * RaggieSoft Engine Room on iPhone, iPad, Mac, or Apple TV) right inside the
	 * browser using Web Crypto (`Apple Root CA - G3` signature chain) and unlocks
	 * the listener's active Studio Pass and/or purchased albums with zero user accounts!
	 *
	 * @param {string} rawJsonText
	 * @param {Array<any>} [catalogAlbums]
	 * @returns {Promise<{ ok: boolean, message: string }>}
	 */
	async importAppleEngineRoomPassJson(rawJsonText, catalogAlbums = []) {
		const verified = await verifyAppleEngineRoomPassBundle(rawJsonText, catalogAlbums);
		if (!verified.ok) {
			return { ok: false, message: verified.message };
		}

		if (verified.hasStudioPass) {
			this.hasStudioPass = true;
			this.studioPassExpiresAtMs = Math.max(
				this.studioPassExpiresAtMs,
				verified.studioPassExpiresAtMs
			);
		}
		if (verified.unlockedAlbumKeys.length > 0) {
			this.unlockedAlbumKeys = Array.from(
				new Set([...verified.unlockedAlbumKeys, ...this.unlockedAlbumKeys])
			);
		}
		if (verified.verifiedSignedTransactions.length > 0) {
			this.verifiedAppleTransactions = Array.from(
				new Set([...verified.verifiedSignedTransactions, ...this.verifiedAppleTransactions])
			);
		}
		this.persistEntitlements();
		return { ok: true, message: verified.message };
	}

	/**
	 * Claims a 5-minute 6-character pairing code (`K7P-9M2`) generated inside
	 * RaggieSoft Engine Room on iPhone, iPad, Mac, or Apple TV, consumes the
	 * one-time temporary relay slot, and verifies Apple's digital signatures
	 * locally in Web Crypto before unlocking Studio Audio & Story Cinema!
	 *
	 * @param {string} codeInput
	 * @param {Array<any>} [catalogAlbums]
	 * @returns {Promise<{ ok: boolean, message: string }>}
	 */
	async claimApplePairingCode(codeInput, catalogAlbums = []) {
		const cleaned = String(codeInput || '')
			.toUpperCase()
			.replace(/[^A-Z0-9]/g, '');
		if (cleaned.length !== 6) {
			return {
				ok: false,
				message:
					'Enter the 6-character pairing code shown in RaggieSoft Engine Room on your Apple device (for example, K7P-9M2).'
			};
		}

		try {
			const res = await fetch(
				`${APPLE_PAIRING_RELAY_URL}?code=${encodeURIComponent(cleaned)}`,
				{
					method: 'GET',
					headers: { Accept: 'application/json' },
					cache: 'no-store'
				}
			);
			const data = await res.json().catch(() => null);
			if (!res.ok || !data?.ok || !data?.bundle) {
				return {
					ok: false,
					message:
						data?.error ||
						'That 6-character pairing code was not found or expired after 5 minutes. Tap Show 5-Minute QR & Pairing Code on your Apple device for a fresh code.'
				};
			}
			return await this.importAppleEngineRoomPassJson(
				JSON.stringify(data.bundle),
				catalogAlbums
			);
		} catch {
			return {
				ok: false,
				message:
					'Could not reach the pairing service right now. You can also export an Engine Room Pass file from your Apple device and import it offline.'
			};
		}
	}

	/**
	 * Unlinks any bridged Apple Studio Pass or unlocked album receipts from this browser
	 * or shared computer (leaving Windows local `%LOCALAPPDATA%\RaggieSoft\Music` packs untouched).
	 */
	clearLinkedApplePurchases() {
		this.hasStudioPass = false;
		this.studioPassExpiresAtMs = 0;
		this.unlockedAlbumKeys = [];
		this.verifiedAppleTransactions = [];
		this.persistEntitlements();
	}

	/**
	 * Verifies a locally selected Harper Vault `.zip` archive (`<year>-<album>-alac.zip` or
	 * `<year>-<album>-standard-archive.zip` purchased from `store.raggiesoft.com`) directly in
	 * the browser in < 5 ms by inspecting its ZIP Central Directory (`0x02014b50`) in the final
	 * 128 KB of the file—requiring zero server uploads and zero RAM bloat even on 1 GB+ archives!
	 * Rejects free `128 kbps` MP3 `.zip` archives so only paid Studio Vault editions unlock Tier 1.
	 *
	 * @param {File} file
	 * @param {Array<any>} catalogAlbums
	 * @returns {Promise<{ ok: boolean, message: string, albumKey?: string }>}
	 */
	async unlockAlbumFromHarperZipFile(file, catalogAlbums = []) {
		if (!file || typeof file.slice !== 'function') {
			return { ok: false, message: 'Please select a purchased Harper Album Vault (.zip) file.' };
		}
		const lowerFileName = String(file.name || '').toLowerCase();
		if (lowerFileName.includes('free-128kbps') || lowerFileName.includes('free-archive')) {
			return {
				ok: false,
				message:
					'That archive is the free CC BY-SA 4.0 128 kbps MP3 edition. Choose a purchased Apple Lossless (-alac.zip) or Standard V0/OGG (-standard-archive.zip) Vault archive to unlock Studio Audio & Story Cinema.'
			};
		}

		try {
			const tailSize = Math.min(file.size, 131072);
			const tailBuf = await file.slice(Math.max(0, file.size - tailSize), file.size).arrayBuffer();
			const bytes = new Uint8Array(tailBuf);
			const view = new DataView(tailBuf);
			const decoder = new TextDecoder('utf-8', { fatal: false });

			/** @type {string[]} */
			const entryNames = [];
			let i = 0;
			while (i + 46 <= bytes.length) {
				if (view.getUint32(i, true) === 0x02014b50) {
					const nameLen = view.getUint16(i + 28, true);
					const extraLen = view.getUint16(i + 30, true);
					const commentLen = view.getUint16(i + 32, true);
					if (i + 46 + nameLen <= bytes.length) {
						entryNames.push(decoder.decode(bytes.subarray(i + 46, i + 46 + nameLen)));
					}
					i += 46 + nameLen + extraLen + commentLen;
				} else {
					i += 1;
				}
			}

			if (entryNames.length === 0) {
				return {
					ok: false,
					message:
						'Could not read the ZIP directory header. If you purchased a FLAC or WAV solid archive on Windows, import it via Offline Packs.'
				};
			}

			const hasStudioAudioEntries = entryNames.some((n) =>
				/\.(?:m4a|ogg|flac|wav)$/i.test(n)
			);
			const hasHarperMetadata = entryNames.some(
				(n) => /(?:^|\/)(?:read-me\.txt|suno-prompts\/|lyrics\/|album-art\.jpg)/i.test(n)
			);

			if (!hasStudioAudioEntries || !hasHarperMetadata) {
				return {
					ok: false,
					message:
						'Only official Harper Studio Vault archives (-alac.zip or -standard-archive.zip) unlock 320 kbps, Apple Lossless, and Story Cinema.'
				};
			}

			const stem = lowerFileName
				.replace(/\.(?:zip|7z)$/i, '')
				.replace(/\s*\(\d+\)\s*$/, '')
				.replace(/-(?:alac|standard-archive|mp3|flac|ogg|wav)$/i, '');

			const normSlug = (/** @type {string} */ s) =>
				String(s || '')
					.toLowerCase()
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-+|-+$/g, '');

			let matched = catalogAlbums.find((a) => String(a.slug || '').toLowerCase() === stem);
			if (!matched) {
				matched = catalogAlbums.find((a) => {
					const titleSlug = normSlug(a.title);
					const withYear = a.year ? `${a.year}-${titleSlug}` : titleSlug;
					return withYear === stem || titleSlug === stem;
				});
			}
			// Fallback: match track filenames inside the archive against catalog tracks
			if (!matched) {
				const audioBasenames = new Set(
					entryNames
						.filter((n) => /\.(?:m4a|mp3|ogg|flac|wav)$/i.test(n))
						.map((n) =>
							(n.split('/').pop() || '')
								.replace(/\.(?:m4a|mp3|ogg|flac|wav)$/i, '')
								.toLowerCase()
						)
				);
				let bestScore = 0;
				for (const alb of catalogAlbums) {
					const playable = (alb.tracks || []).filter((/** @type {any} */ t) => t.isPlayable);
					if (playable.length === 0) continue;
					const hits = playable.filter((/** @type {any} */ t) =>
						audioBasenames.has(String(t.fileName || '').toLowerCase())
					).length;
					if (hits === playable.length && hits > bestScore) {
						bestScore = hits;
						matched = alb;
					}
				}
			}

			if (!matched) {
				return {
					ok: false,
					message: 'Verified Harper Vault archive, but could not match its album in the catalog.'
				};
			}

			const albumKey = `${matched.artistSlug}/${matched.slug}`.toLowerCase();
			if (!this.unlockedAlbumKeys.includes(albumKey)) {
				this.unlockedAlbumKeys = [albumKey, ...this.unlockedAlbumKeys];
				this.persistEntitlements();
			}

			return {
				ok: true,
				albumKey,
				message: `Unlocked 320 kbps High Quality, Apple Lossless & Story Cinema for "${matched.title}" by ${matched.artist}!`
			};
		} catch {
			return {
				ok: false,
				message: 'Unable to inspect that archive file. Please choose a valid .zip Vault download.'
			};
		}
	}

	/**
	 * Imports a validated `album-addon.json` package (the open creator format for
	 * **RaggieSoft Audio Studio**) into RaggieSoft Engine Room so independent artists
	 * and labels can audition custom albums, liner notes, and timed lyrics!
	 *
	 * @param {string} rawJsonText
	 * @returns {{ ok: boolean, message: string, album?: any }}
	 */
	importIndieAlbumManifest(rawJsonText) {
		try {
			const parsed = JSON.parse(rawJsonText);
			const title = String(parsed?.title || '').trim();
			const artist = String(parsed?.artist || '').trim();
			const slug = String(parsed?.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(
				/^-+|-+$/g,
				''
			);
			const artistSlug = String(
				parsed?.artistSlug || artist.toLowerCase().replace(/[^a-z0-9]+/g, '-')
			).replace(/^-+|-+$/g, '');

			if (!title || !artist || !Array.isArray(parsed?.tracks) || parsed.tracks.length === 0) {
				return {
					ok: false,
					message:
						'Album Add-On file must include an album title, artist name, and at least one song.'
				};
			}

			const albumRecord = {
				id: `${artistSlug}/${slug}`,
				slug,
				artistSlug,
				title,
				artist,
				publisher: String(parsed.publisher || artist).trim(),
				publisherBadge: String(
					parsed.publisherBadge || `Independent Release • ${parsed.publisher || artist}`
				).trim(),
				year: String(parsed.year || new Date().getFullYear()),
				description: String(parsed.description || ''),
				linerNotes: String(parsed.linerNotes || parsed.description || ''),
				artwork: String(parsed.artwork || '/icons/icon-512.png?v=3'),
				source: 'imported',
				importedAt: new Date().toISOString(),
				tracks: parsed.tracks.map((/** @type {any} */ t, /** @type {number} */ idx) => ({
					id: String(t.id || `${artistSlug}-${slug}-1-${idx + 1}`),
					title: String(t.title || `Track ${idx + 1}`),
					artist,
					artistSlug,
					album: title,
					albumSlug: slug,
					artwork: String(t.artwork || parsed.artwork || '/icons/icon-512.png?v=3'),
					audioUrl: String(t.audioUrl || ''),
					vttUrl: String(t.vttUrl || ''),
					lyrics: String(t.lyrics || ''),
					loreNote: String(t.loreNote || t.notes || ''),
					duration: String(t.duration || '0:00'),
					disc: Number(t.disc) || 1,
					track: Number(t.track) || idx + 1,
					isrc: String(t.isrc || ''),
					isPlayable: Boolean(t.audioUrl)
				}))
			};

			this.indieAlbums = [albumRecord, ...this.indieAlbums.filter((a) => a.id !== albumRecord.id)];
			this.persistImportedIndieAlbums();
			return {
				ok: true,
				message: `Added "${albumRecord.title}" by ${albumRecord.artist} to your Independent Releases shelf.`,
				album: albumRecord
			};
		} catch {
			return {
				ok: false,
				message:
					'Could not read that Album Add-On file. Please choose a valid album-addon.json file.'
			};
		}
	}

	/**
	 * Removes a browser-imported Indie Album Add-On from `localStorage`.
	 * @param {string} albumId
	 */
	removeImportedIndieAlbum(albumId) {
		this.indieAlbums = this.indieAlbums.filter(
			(a) => !(a.id === albumId && a.source !== 'desktop')
		);
		this.persistImportedIndieAlbums();
	}

	persistImportedIndieAlbums() {
		if (typeof window === 'undefined') return;
		try {
			const importedOnly = this.indieAlbums.filter((a) => a.source !== 'desktop');
			localStorage.setItem(INDIE_ADDONS_STORAGE_KEY, JSON.stringify(importedOnly));
		} catch {
			// Ignore
		}
	}

	/**
	 * Broadcasts live playback & synchronized lyric telemetry to sibling RaggieSoft
	 * apps (`books.raggiesoft.com` tabs via `BroadcastChannel`, and Windows
	 * `BookReader.exe` via `window.chrome.webview` Named Pipe relay).
	 *
	 * @param {Object} payload
	 * @param {string} payload.title
	 * @param {string} payload.artist
	 * @param {string} payload.album
	 * @param {string} payload.artistSlug
	 * @param {string} payload.albumSlug
	 * @param {string} payload.lyric
	 * @param {string} payload.positionLabel
	 * @param {boolean} payload.isPlaying
	 */
	broadcastNowPlayingTelemetry(payload) {
		if (typeof window === 'undefined' || !payload.title) return;

		if (this._companionChannel) {
			try {
				this._companionChannel.postMessage({
					type: 'NOW_PLAYING',
					...payload,
					timestamp: Date.now()
				});
			} catch {
				// Ignore closed channel errors
			}
		}

		const winAny = /** @type {any} */ (window);
		if (winAny.chrome?.webview && typeof winAny.chrome.webview.postMessage === 'function') {
			try {
				winAny.chrome.webview.postMessage({
					type: 'PLAYER_TELEMETRY',
					...payload
				});
			} catch {
				// Ignore host postMessage errors
			}
		}
	}

	/**
	 * Assembles the cross-platform `raggiesoft-listening-backup.json` (`schemaVersion: 1`)
	 * document compatible 1:1:1 across PWA, macOS, and Windows!
	 *
	 * @param {any} playerInstance
	 */
	buildBackupObject(playerInstance) {
		const savedSession = playerInstance?.getSavedSession?.() || null;
		const activeTrack = playerInstance?.currentTrack?.id
			? playerInstance.currentTrack
			: savedSession?.track || null;
		const activePos = playerInstance?.currentTrack?.id
			? playerInstance.currentTime || 0
			: savedSession?.time || 0;

		return {
			schemaVersion: 1,
			app: 'RaggieSoft Engine Room',
			exportedAt: new Date().toISOString(),
			theme: {
				palette: themeManager.theme || 'studio',
				colorMode: themeManager.colorMode || 'auto'
			},
			streamingQuality: playerInstance?.streamingQuality || 'auto',
			soundPreset: playerInstance?.soundPreset || 'studio',
			crossfadeSeconds: Number(playerInstance?.crossfadeSeconds) || 0,
			preferredDsp: dspManager.preferredDsp || 'spotify',
			autoplayDeepLinks: Boolean(dspManager.autoplayDeepLinks),
			favoriteTrackIds: [...this.favoriteTrackIds],
			favoriteAlbumKeys: [...this.favoriteAlbumKeys],
			userPlaylists: (playlistManager.playlists || []).map((pl) => ({
				id: pl.id,
				name: pl.name,
				description: pl.description || '',
				createdAt: pl.createdAt || new Date().toISOString(),
				updatedAt: pl.updatedAt || new Date().toISOString(),
				trackSpecs: Array.isArray(pl.trackSpecs) ? pl.trackSpecs : []
			})),
			lastSession: activeTrack?.id
				? {
						artistSlug: activeTrack.artistSlug || '',
						albumSlug: activeTrack.albumSlug || '',
						trackId: activeTrack.id || '',
						fileName: activeTrack.fileName || '',
						title: activeTrack.title || '',
						artist: activeTrack.artist || '',
						album: activeTrack.album || '',
						artwork: activeTrack.artwork || '',
						audioUrl: activeTrack.audioUrl || '',
						vttUrl: activeTrack.vttUrl || '',
						isrc: activeTrack.isrc || '',
						positionSeconds: Math.max(0, Math.round(activePos))
					}
				: null,
			applePurchasePass:
				this.verifiedAppleTransactions.length > 0
					? {
							schemaVersion: 1,
							bundleId: 'com.raggiesoft.EngineRoom',
							signedTransactions: [...this.verifiedAppleTransactions]
						}
					: undefined
		};
	}

	/**
	 * Downloads `raggiesoft-listening-backup.json` directly to the listener's device.
	 * @param {any} playerInstance
	 */
	downloadBackupFile(playerInstance) {
		if (typeof window === 'undefined' || typeof document === 'undefined') return;
		const data = this.buildBackupObject(playerInstance);
		const json = JSON.stringify(data, null, 2);
		const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		const dateStamp = new Date().toISOString().slice(0, 10);
		link.href = url;
		link.download = `raggiesoft-engine-room-backup-${dateStamp}.json`;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1500);
	}

	/**
	 * Restores playlists, favorites, themes, sound presets, streaming service preference,
	 * saved Continue Listening position, and any embedded Apple Engine Room Pass from a
	 * `raggiesoft-listening-backup.json` file!
	 *
	 * @param {string} rawJson
	 * @param {any} playerInstance
	 * @param {Array<any>} [catalogAlbums]
	 * @returns {{ ok: boolean, message: string }}
	 */
	restoreFromBackupJson(rawJson, playerInstance, catalogAlbums = []) {
		try {
			const doc = JSON.parse(rawJson);
			if (!doc || typeof doc !== 'object' || Number(doc.schemaVersion) < 1) {
				return {
					ok: false,
					message: 'That file does not look like a RaggieSoft Engine Room backup.'
				};
			}

			// 1. Restore Theme Palette & Light/Dark Appearance Mode
			if (doc.theme && typeof doc.theme === 'object') {
				if (doc.theme.palette && THEME_PALETTES.some((p) => p.id === doc.theme.palette)) {
					themeManager.setTheme(doc.theme.palette);
				}
				if (['auto', 'light', 'dark'].includes(doc.theme.colorMode)) {
					themeManager.setColorMode(doc.theme.colorMode);
				}
			}

			// 2. Restore Streaming Quality, Sound Preset & Crossfade
			if (playerInstance) {
				if (
					typeof doc.streamingQuality === 'string' &&
					typeof playerInstance.setStreamingQuality === 'function'
				) {
					playerInstance.setStreamingQuality(doc.streamingQuality);
				}
				if (
					typeof doc.soundPreset === 'string' &&
					typeof playerInstance.setSoundPreset === 'function'
				) {
					playerInstance.setSoundPreset(doc.soundPreset);
				}
				if (
					typeof doc.crossfadeSeconds === 'number' &&
					typeof playerInstance.setCrossfadeSeconds === 'function'
				) {
					playerInstance.setCrossfadeSeconds(doc.crossfadeSeconds);
				}
			}

			// 3. Restore Preferred Streaming Service & Autoplay Preference
			if (doc.preferredDsp && DSP_ORDER.includes(doc.preferredDsp)) {
				dspManager.setPreferredDsp(doc.preferredDsp);
			}
			if (typeof doc.autoplayDeepLinks === 'boolean') {
				dspManager.setAutoplayDeepLinks(doc.autoplayDeepLinks);
			}

			// 4. Merge Favorite Songs & Albums (preserving existing favorites + adding imported ones)
			if (Array.isArray(doc.favoriteTrackIds)) {
				const mergedTracks = new Set([
					...this.favoriteTrackIds,
					...doc.favoriteTrackIds.filter((/** @type {any} */ x) => typeof x === 'string')
				]);
				this.favoriteTrackIds = Array.from(mergedTracks);
			}
			if (Array.isArray(doc.favoriteAlbumKeys)) {
				const mergedAlbums = new Set([
					...this.favoriteAlbumKeys,
					...doc.favoriteAlbumKeys.filter((/** @type {any} */ x) => typeof x === 'string')
				]);
				this.favoriteAlbumKeys = Array.from(mergedAlbums);
			}
			this.saveFavorites();

			// 5. Merge Custom User Playlists (`{ id, name, description, createdAt, updatedAt, trackSpecs }`)
			let restoredPlaylistCount = 0;
			if (Array.isArray(doc.userPlaylists)) {
				const existingById = new Map((playlistManager.playlists || []).map((pl) => [pl.id, pl]));
				for (const incoming of doc.userPlaylists) {
					const plName = String(incoming?.name || incoming?.title || '').trim();
					if (!plName) continue;
					const id = incoming.id || `pl-${Date.now()}-${restoredPlaylistCount}`;
					const rawSpecs = Array.isArray(incoming.trackSpecs)
						? incoming.trackSpecs
						: Array.isArray(incoming.tracks)
							? incoming.tracks
							: [];
					existingById.set(id, {
						id,
						name: plName,
						description: incoming.description || '',
						createdAt: incoming.createdAt || new Date().toISOString(),
						updatedAt: new Date().toISOString(),
						trackSpecs: rawSpecs
					});
					restoredPlaylistCount += 1;
				}
				playlistManager.playlists = Array.from(existingById.values());
				if (typeof playlistManager.save === 'function') {
					playlistManager.save();
				}
			}

			// 6. Restore Last-Played Session ("Continue Listening") without auto-starting audio
			if (doc.lastSession && doc.lastSession.audioUrl && typeof window !== 'undefined') {
				const restoredTrack = {
					id:
						doc.lastSession.trackId || `${doc.lastSession.artistSlug}-${doc.lastSession.albumSlug}`,
					title: doc.lastSession.title || 'Saved Song',
					artist: doc.lastSession.artist || 'Engine Room Records',
					artistSlug: doc.lastSession.artistSlug || '',
					album: doc.lastSession.album || '',
					albumSlug: doc.lastSession.albumSlug || '',
					artwork: doc.lastSession.artwork || '',
					audioUrl: doc.lastSession.audioUrl,
					vttUrl: doc.lastSession.vttUrl || '',
					isrc: doc.lastSession.isrc || ''
				};
				try {
					localStorage.setItem(
						'raggiesoft-music-last-session',
						JSON.stringify({
							track: restoredTrack,
							time: Number(doc.lastSession.positionSeconds) || 0,
							queue: [restoredTrack],
							currentIndex: 0,
							volume: playerInstance?.volume ?? 1,
							updatedAt: Date.now()
						})
					);
					if (playerInstance) {
						playerInstance.hasSavedSession = true;
					}
				} catch {
					// Ignore
				}
			}

			// 7. If the backup came from an Apple device carrying signed purchase receipts,
			//    verify and activate them asynchronously in Web Crypto!
			if (
				doc.applePurchasePass &&
				Array.isArray(doc.applePurchasePass.signedTransactions) &&
				doc.applePurchasePass.signedTransactions.length > 0
			) {
				const resolveAlbums =
					catalogAlbums.length > 0
						? Promise.resolve(catalogAlbums)
						: import('./data/musicData.js').then((m) => m.allAlbums || []);
				void resolveAlbums.then((albums) =>
					this.importAppleEngineRoomPassJson(JSON.stringify(doc.applePurchasePass), albums)
				);
			}

			return {
				ok: true,
				message: `Backup restored (${this.favoriteTrackIds.length} favorite songs, ${restoredPlaylistCount} custom playlists, and your appearance & sound settings).`
			};
		} catch {
			return {
				ok: false,
				message:
					'Could not read that backup file. Please select a valid raggiesoft-listening-backup.json file.'
			};
		}
	}

	/**
	 * Builds a compact, zero-account Cross-Device Sync URL
	 * (`https://music.raggiesoft.com/settings?sync=<base64url>`) matching Apple (`iOS/iPadOS/macOS/tvOS`)
	 * 1:1 so listeners can scan a QR code or paste a link to merge Favorites, Custom Playlists,
	 * and their Last-Played Resume spot across Apple, Windows, and Web browsers!
	 *
	 * @param {any} playerInstance
	 * @returns {string}
	 */
	buildPortableSyncLink(playerInstance) {
		const savedSession = playerInstance?.getSavedSession?.() || null;
		const activeTrack = playerInstance?.currentTrack?.id
			? playerInstance.currentTrack
			: savedSession?.track || null;
		const activePos = playerInstance?.currentTrack?.id
			? playerInstance.currentTime || 0
			: savedSession?.time || 0;

		const payload = {
			v: 1,
			ft: [...this.favoriteTrackIds].sort(),
			fa: [...this.favoriteAlbumKeys].sort(),
			so: 'newest',
			pl: (playlistManager.playlists || []).slice(0, 24).map((pl) => ({
				n: pl.name,
				d: pl.description || '',
				t: (pl.trackSpecs || []).map((s) => `${s.artistSlug}/${s.albumSlug}/${s.trackId}`)
			})),
			ls: activeTrack?.id
				? {
						a: activeTrack.artistSlug || '',
						b: activeTrack.albumSlug || '',
						t: activeTrack.id || '',
						f: activeTrack.fileName || '',
						ti: activeTrack.title || '',
						ar: activeTrack.artist || '',
						al: activeTrack.album || '',
						p: Math.max(0, Math.round(activePos)),
						qk: 'album',
						qs: `${activeTrack.artistSlug || ''}/${activeTrack.albumSlug || ''}`
					}
				: undefined
		};

		try {
			const bytes = new TextEncoder().encode(JSON.stringify(payload));
			let bin = '';
			for (let i = 0; i < bytes.length; i++) {
				bin += String.fromCharCode(bytes[i]);
			}
			const b64Url = (typeof btoa === 'function' ? btoa(bin) : '')
				.replace(/\+/g, '-')
				.replace(/\//g, '_')
				.replace(/=+$/g, '');
			return `https://music.raggiesoft.com/settings?sync=${b64Url}`;
		} catch {
			return 'https://music.raggiesoft.com/settings';
		}
	}

	/**
	 * Imports and merges Favorites, Custom Playlists, and Last-Played Resume spot from
	 * a Cross-Device Sync URL (`https://music.raggiesoft.com/settings?sync=...`), raw sync token,
	 * or pasted JSON backup text.
	 *
	 * @param {string} rawInput
	 * @param {any} playerInstance
	 * @returns {{ ok: boolean, message: string }}
	 */
	importPortableSyncLinkOrCode(rawInput, playerInstance) {
		const trimmed = String(rawInput || '').trim();
		if (!trimmed) {
			return { ok: false, message: 'Paste a Cross-Device Sync Link or Code first.' };
		}
		if (trimmed.startsWith('{')) {
			return this.restoreFromBackupJson(trimmed, playerInstance);
		}

		try {
			let token = trimmed;
			if (trimmed.includes('sync=')) {
				const after = trimmed.split('sync=')[1] || '';
				token = after.split('&')[0].split('#')[0];
			}
			token = decodeURIComponent(token).replace(/-/g, '+').replace(/_/g, '/');
			while (token.length % 4 !== 0) {
				token += '=';
			}
			const bin = atob(token);
			const bytes = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) {
				bytes[i] = bin.charCodeAt(i);
			}
			const payload = JSON.parse(new TextDecoder().decode(bytes));
			if (!payload || typeof payload !== 'object') {
				return { ok: false, message: 'Could not read that Cross-Device Sync Link.' };
			}

			if (Array.isArray(payload.ft)) {
				this.favoriteTrackIds = Array.from(
					new Set([
						...this.favoriteTrackIds,
						...payload.ft.filter((/** @type {any} */ x) => typeof x === 'string')
					])
				);
			}
			if (Array.isArray(payload.fa)) {
				this.favoriteAlbumKeys = Array.from(
					new Set([
						...this.favoriteAlbumKeys,
						...payload.fa.filter((/** @type {any} */ x) => typeof x === 'string')
					])
				);
			}
			this.saveFavorites();

			let mergedPlaylists = 0;
			if (Array.isArray(payload.pl)) {
				playlistManager.init();
				const nextPlaylists = [...(playlistManager.playlists || [])];
				for (const entry of payload.pl) {
					const name = String(entry?.n || '').trim();
					if (!name || !Array.isArray(entry.t)) continue;
					const specs = entry.t
						.map((/** @type {string} */ rawSpec) => {
							const parts = String(rawSpec).split('/');
							if (parts.length !== 3) return null;
							return { artistSlug: parts[0], albumSlug: parts[1], trackId: parts[2] };
						})
						.filter(Boolean);
					const existingIdx = nextPlaylists.findIndex(
						(p) => p.name.toLowerCase() === name.toLowerCase()
					);
					if (existingIdx >= 0) {
						const existing = nextPlaylists[existingIdx];
						const seenKeys = new Set(
							existing.trackSpecs.map((s) => `${s.artistSlug}/${s.albumSlug}/${s.trackId}`)
						);
						const mergedSpecs = [...existing.trackSpecs];
						for (const sp of specs) {
							if (!sp) continue;
							const k = `${sp.artistSlug}/${sp.albumSlug}/${sp.trackId}`;
							if (!seenKeys.has(k)) {
								seenKeys.add(k);
								mergedSpecs.push(sp);
							}
						}
						nextPlaylists[existingIdx] = {
							...existing,
							updatedAt: new Date().toISOString(),
							trackSpecs: mergedSpecs
						};
					} else {
						nextPlaylists.unshift({
							id: `pl-${Date.now()}-${mergedPlaylists}`,
							name,
							description: String(entry.d || 'Synced across devices'),
							createdAt: new Date().toISOString(),
							updatedAt: new Date().toISOString(),
							trackSpecs: /** @type {any} */ (specs)
						});
					}
					mergedPlaylists += 1;
				}
				playlistManager.playlists = nextPlaylists;
				playlistManager.save();
			}

			if (payload.ls && payload.ls.a && payload.ls.b && typeof window !== 'undefined') {
				const ls = payload.ls;
				const audioFallback = ls.f
					? `https://assets.raggiesoft.com/engine-room-records/artists/${ls.a}/${ls.b}/web-mp3/${ls.f}.mp3`
					: '';
				if (audioFallback) {
					const restoredTrack = {
						id: ls.t || `${ls.a}-${ls.b}-1-1`,
						fileName: ls.f || '',
						title: ls.ti || 'Saved Song',
						artist: ls.ar || 'Engine Room Records',
						artistSlug: ls.a,
						album: ls.al || '',
						albumSlug: ls.b,
						artwork: `https://assets.raggiesoft.com/engine-room-records/artists/${ls.a}/${ls.b}/album-art.jpg`,
						audioUrl: audioFallback
					};
					try {
						localStorage.setItem(
							'raggiesoft-music-last-session',
							JSON.stringify({
								track: restoredTrack,
								time: Number(ls.p) || 0,
								queue: [restoredTrack],
								currentIndex: 0,
								volume: playerInstance?.volume ?? 1,
								updatedAt: Date.now()
							})
						);
						if (playerInstance) {
							playerInstance.hasSavedSession = true;
						}
					} catch {
						// Ignore restricted storage
					}
				}
			}

			return {
				ok: true,
				message: `Synced across devices (${this.favoriteTrackIds.length} favorite songs, ${this.favoriteAlbumKeys.length} favorite albums, ${mergedPlaylists} playlists synced).`
			};
		} catch {
			return {
				ok: false,
				message: 'Could not decode that Sync Link or Code. Please copy the full link and try again.'
			};
		}
	}
}

export const listenerVault = new ListenerVaultManager();
