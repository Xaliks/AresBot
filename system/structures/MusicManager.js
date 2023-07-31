"use strict";

const { EventEmitter, once } = require("node:events");
const { Collection } = require("discord.js");
const { fetch } = require("undici");
const crypto = require("node:crypto");
const cheerio = require("cheerio");
const ws = require("ws");
const _ = require("lodash");

const State = {
	CONNECTING: 0,
	NEARLY: 1,
	CONNECTED: 2,
	RECONNECTING: 3,
	DISCONNECTING: 4,
	DISCONNECTED: 5,
};

const VoiceState = {
	SESSION_READY: 0,
	SESSION_ID_MISSING: 1,
	SESSION_ENDPOINT_MISSING: 2,
	SESSION_FAILED_UPDATE: 3,
};

const OpCode = {
	PLAYER_UPDATE: "playerUpdate",
	STATS: "stats",
	EVENT: "event",
	READY: "ready",
};

const LoadType = {
	TRACK: "track",
	PLAYLIST: "playlist",
	SEARCH: "search",
	EMPTY: "empty",
	ERROR: "error",
};

const TrackEndReason = {
	FINISHED: "finished",
	REPLACED: "replaced",
	LOAD_FAILED: "loadFailed",
};

const SearchService = {
	yandexMusic: "ymsearch",
	spotify: "spsearch",
	youtube: "ytsearch",
	// soundCloud: "scsearch"
};

const RepeatMode = {
	off: 0,
	track: 1,
	queue: 2,
};

const ManagerDefaultOptions = {
	resume: false,
	resumeTimeout: 30,
	resumeByLibrary: false,
	reconnectTries: 3,
	reconnectInterval: 5,
	restTimeout: 60,
	moveOnDisconnect: false,
	userAgent: "AresBot",
	structures: {},
	voiceConnectionTimeout: 15,
};

const NodeDefaultOptions = {
	name: "Default",
	url: "",
	auth: "",
	secure: false,
};

function wait(ms) {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

const SPOTIFY_BASE_URL_REGEX = "(?:https?://)?(?:www.)?(?:open|play|embed).spotify.com";
const SPOTIFY_ID_REGEX = "(?<id>[a-zA-Z0-9]{22})";
const SPOTIFY_TRACK_REGEX = new RegExp(`(spotify:track:|${SPOTIFY_BASE_URL_REGEX}/track/)${SPOTIFY_ID_REGEX}`);
const SPOTIFY_ALBUM_REGEX = new RegExp(`(spotify:album:|${SPOTIFY_BASE_URL_REGEX}/album/)${SPOTIFY_ID_REGEX}`);
const SPOTIFY_PLAYLIST_REGEX = new RegExp(
	`(?:(?:spotify:(?:(?:user:\w{1,30}(?::playlist)?)|(?:playlist)):)|(?:${SPOTIFY_BASE_URL_REGEX}/(?:(?:user\/\w{1,30}(?:\/playlist)?)|(?:playlist))\/))${SPOTIFY_ID_REGEX}`,
);

const YANDEXMUSIC_BASE_URL_REGEX = "(?:https?://)?(?:www.)?music.yandex.(?:com|ru)";
const YANDEXMUSIC_TRACK_REGEX = new RegExp(`${YANDEXMUSIC_BASE_URL_REGEX}/(?:album/\\d+/)?track/(?<id>\\d+)`);
const YANDEXMUSIC_ALBUM_REGEX = new RegExp(`${YANDEXMUSIC_BASE_URL_REGEX}/album/(?<id>\\d+)`);
const YANDEXMUSIC_PLAYLIST_REGEX = new RegExp(
	`${YANDEXMUSIC_BASE_URL_REGEX}/users/(?<userId>[a-zA-Z0-9-.]{1,30})/playlists/(?<id>\\d+)`,
);

class Connection extends EventEmitter {
	/**
	 * @param manager The manager of this connection
	 * @param options The options to pass in connection creation
	 * @param options.guildId GuildId in which voice channel to connect to is located
	 * @param options.shardId ShardId in which the guild exists
	 * @param options.channelId ChannelId of voice channel to connect to
	 * @param options.deaf Optional boolean value to specify whether to deafen the current bot user
	 * @param options.mute Optional boolean value to specify whether to mute the current bot user
	 */
	constructor(manager, options) {
		super();

		this.manager = manager;
		this.guildId = options.guildId;
		this.channelId = options.channelId;
		this.shardId = options.shardId;
		this.muted = options.mute ?? false;
		this.deafened = options.deaf ?? false;
		this.sessionId = null;
		this.region = null;
		this.state = State.DISCONNECTED;
		this.moved = false;
		this.reconnecting = false;
		this.established = false;
		this.serverUpdate = null;
	}

	/**
	 * Set the deafen status for the current bot user
	 * @param deaf Boolean value to indicate whether to deafen or undeafen
	 * @defaultValue false
	 */
	setDeaf(deaf = false) {
		this.deafened = deaf;
		this.sendVoiceUpdate();
	}

	/**
	 * Set the mute status for the current bot user
	 * @param mute Boolean value to indicate whether to mute or unmute
	 * @defaultValue false
	 */
	setMute(mute = false) {
		this.muted = mute;
		this.sendVoiceUpdate();
	}

	/**
	 * Disconnect the current bot user from the connected voice channel
	 */
	disconnect() {
		this.channelId = null;
		this.deafened = false;
		this.muted = false;
		this.sendVoiceUpdate();
		this.manager.connections.delete(this.guildId);
		this.state = State.DISCONNECTED;
		this.debug(`[Voice] -> [Node] & [Discord] : Connection Destroyed | Guild: ${this.guildId}`);
	}

	/**
	 * Connect the current bot user to a voice channel
	 */
	async connect() {
		this.state = State.RECONNECTING;
		this.sendVoiceUpdate();
		this.debug(`[Voice] -> [Discord] : Requesting Connection | Guild: ${this.guildId}`);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), this.manager.options.voiceConnectionTimeout * 1_000);

		try {
			const [status] = await once(this, "connectionUpdate", { signal: controller.signal });

			switch (status) {
				case VoiceState.SESSION_ID_MISSING:
					throw new Error("The voice connection is not established due to missing session id");
				case VoiceState.SESSION_ENDPOINT_MISSING:
					throw new Error("The voice connection is not established due to missing connection endpoint");
				default:
					break;
			}

			this.state = State.CONNECTED;
		} catch (error) {
			this.debug(`[Voice] </- [Discord] : Request Connection Failed | Guild: ${this.guildId}`);

			if (error.name === "AbortError") {
				throw new Error(
					`The voice connection is not established in ${this.manager.options.voiceConnectionTimeout} seconds`,
				);
			}

			throw error;
		} finally {
			clearTimeout(timeout);
		}
	}

	/**
	 * Update Session ID, Channel ID, Deafen status and Mute status of this instance
	 *
	 * @param options.session_id ID of this session
	 * @param options.channel_id ID of currently connected voice channel
	 * @param options.self_deaf Boolean that indicates if the current bot user is deafened or not
	 * @param options.self_mute Boolean that indicates if the current bot user is muted or not
	 */
	setStateUpdate(options) {
		const { session_id, channel_id, self_deaf, self_mute } = options;

		if (this.channelId && channel_id && this.channelId !== channel_id) {
			this.moved = true;
			this.debug(`[Voice] <- [Discord] : Channel Moved | Old Channel: ${this.channelId} Guild: ${this.guildId}`);
		}

		this.channelId = channel_id || this.channelId;

		if (!channel_id) {
			this.state = State.DISCONNECTED;
			this.debug(`[Voice] <- [Discord] : Channel Disconnected | Guild: ${this.guildId}`);
		}

		this.deafened = self_deaf;
		this.muted = self_mute;
		this.sessionId = session_id || null;
		this.debug(
			`[Voice] <- [Discord] : State Update Received | Channel: ${this.channelId} Session ID: ${session_id} Guild: ${this.guildId}`,
		);
	}

	/**
	 * Sets the server update data for this connection
	 */
	setServerUpdate(data) {
		if (!data.endpoint) {
			this.emit("connectionUpdate", VoiceState.SESSION_ENDPOINT_MISSING);
			return;
		}

		if (!this.sessionId) {
			this.emit("connectionUpdate", VoiceState.SESSION_ID_MISSING);
			return;
		}

		if (this.region && !data.endpoint.startsWith(this.region)) {
			this.moved = true;
			this.debug(`[Voice] <- [Discord] : Voice Region Moved | Old Region: ${this.region} Guild: ${this.guildId}`);
		}

		this.region = data.endpoint.split(".").shift()?.replace(/[0-9]/g, "") || null;
		this.serverUpdate = data;
		this.emit("connectionUpdate", VoiceState.SESSION_READY);
		this.debug(`[Voice] <- [Discord] : Server Update Received | Server: ${this.region} Guild: ${this.guildId}`);
	}

	/**
	 * Send voice data to discord
	 * @internal
	 */
	sendVoiceUpdate() {
		this.send({ guild_id: this.guildId, channel_id: this.channelId, self_deaf: this.deafened, self_mute: this.muted });
	}

	/**
	 * Send data to Discord
	 * @param data The data to send
	 */
	send(data) {
		return this.manager.client.ws.shards.get(this.shardId)?.send({ op: 4, d: data }, false);
	}

	/**
	 * Emits a debug log
	 */
	debug(message) {
		this.manager.emit("debug", this.constructor.name, message);
	}
}

class Player extends EventEmitter {
	/**
	 * @param node An instance of Node (Lavalink API wrapper)
	 * @param connection An instance of connection class
	 */
	constructor(node, connection) {
		super();

		this.connection = connection;
		this.guildId = connection.guildId;
		this.node = node;
		this.volume = 100;
		this.paused = false;
		this.position = 0;
		this.queue = new Queue(this);
		this.ping = 0;
		this.filters = {};
		this.textChannel = null;
		this.messageId = null;
		this.repeat = RepeatMode.off;
	}

	emit(name, ...args) {
		this.node.manager.emit(`player${_.capitalize(name)}`, this, ...args);

		return super.emit(name === "error" ? Symbol.for("nodejs.rejection") : name, ...args);
	}

	get playerData() {
		return {
			guildId: this.guildId,
			playerOptions: {
				track: this.queue.currentTrack,
				position: this.position,
				paused: this.paused,
				filters: this.filters,
				voice: {
					token: this.connection.serverUpdate.token,
					endpoint: this.connection.serverUpdate.endpoint,
					sessionId: this.connection.sessionId,
				},
				volume: this.volume,
			},
		};
	}

	/**
	 * Play a new track
	 */
	async playTrack({
		track,
		addToQueue = true,
		queuePosition = this.queue.position || 1,
		paused = this.paused,
		position = 0,
		endTime,
		volume = this.volume,
		filters = {},
		textChannel,
		requestedBy,
		force = false,
	} = {}) {
		this.paused = paused;
		this.position = position;
		this.volume = volume;
		_.merge(this.filters, filters);

		// Trying to find the same track in the queue
		// If found, set encoded and length props to current
		const sameTrack = this.queue.find((queueTrack) => queueTrack.id === track.id);
		if (sameTrack) {
			track.encoded = sameTrack.encoded;
			track.length = sameTrack.length;
		}

		if (track.sourceName === "spotify") {
			if (!track.encoded) {
				// Trying to find this track in yandex music
				// If not found, trying to find on youtube
				const yandexMusicTrack = await this.node.rest.searchTrack(
					`${track.artists.map((artist) => artist.name).join(", ")} - ${track.title}`,
					[SearchService.yandexMusic],
				);
				if (yandexMusicTrack.loadType === LoadType.SEARCH) {
					track.yandexMusicUrlTimestamp = 0;
					track.id = yandexMusicTrack.data[0].id;
					track.length = yandexMusicTrack.data[0].length;
					track.fetchLyrics({ sourceName: "yandexMusic" });
				} else {
					const youtubeVideo = await this.node.rest.findTrackYoutube(track);
					if (youtubeVideo) {
						track.encoded = youtubeVideo.encoded;
						track.length = youtubeVideo.length;
					}
				}
			}
		}

		if (track.sourceName === "yandexMusic" || "yandexMusicUrlTimestamp" in track) {
			if (Date.now() - (track.yandexMusicUrlTimestamp || 0) > 30 * 60_000) {
				track.yandexMusicUrlTimestamp = Date.now();

				const downloadInfo = await this.node.manager.fetchYandexMusic(`/tracks/${track.id}/download-info`);
				const [{ downloadInfoUrl }] = downloadInfo.result
					.filter(({ codec }) => codec === "mp3")
					.sort((a, b) => b.bitrateInKbps - a.bitrateInKbps);
				const $ = await fetch(downloadInfoUrl)
					.then((data) => data.text())
					.then((text) => cheerio.load(text, { xmlMode: true }));

				const host = $("host").text();
				const path = $("path").text();
				const ts = $("ts").text();
				const s = $("s").text();

				const sign = crypto
					.createHash("md5")
					.update(`XGRlBW9FXlekgbPrRHuSiA${path.slice(1)}${s}`)
					.digest("hex");

				const loadedTrack = await this.node.rest.resolve(`https://${host}/get-mp3/${sign}/${ts}${path}`);

				track.encoded = loadedTrack.data.encoded;
			}
		}

		if (addToQueue) this.queue.add(track);
		if (queuePosition) this.queue.position = queuePosition;
		if (textChannel) this.textChannel = textChannel;
		if (requestedBy) track.requestedBy = requestedBy;
		track.fetchLyrics();

		if (force || !this.playing) {
			await this.node.rest.updatePlayer({
				guildId: this.guildId,
				noReplace: false,
				playerOptions: {
					encodedTrack: track.encoded,
					paused,
					position,
					endTime: endTime || undefined,
					volume,
					filters: this.filters,
				},
			});
		}

		return this;
	}

	/**
	 * Pause/Play the currently playing track
	 */
	async pauseTrack(paused = !this.paused) {
		this.paused = paused;

		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { paused },
		});

		this.emit("update", this.queue.currentTrack);

		return this;
	}

	/**
	 * Seek to a specific time in the currently playing track
	 * @param position Position to seek to in milliseconds
	 */
	async seekTo(position) {
		this.position = position;

		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { position },
		});

		this.emit("update", this.queue.currentTrack);

		return this;
	}

	/**
	 * Sets the global volume of the player
	 * @param options.volume Target volume 0-1000
	 * @param options.filterVolume Target filter volume 0.0-0.5
	 */
	async setVolume(volume) {
		this.volume = volume;

		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { volume: this.volume, filters: this.filters },
		});

		this.emit("update", this.queue.currentTrack);

		return this;
	}

	/**
	 * Resumes the current track
	 * @param options An object that conforms to ResumeOptions that specify behavior on resuming
	 */
	async resume(options = {}) {
		const data = this.playerData;

		if (options.noReplace) data.noReplace = options.noReplace;
		if (options.startTime) data.playerOptions.position = options.startTime;
		if (options.endTime) data.playerOptions.position;
		if (options.pause) data.playerOptions.paused = options.pause;

		await this.update(data);
		this.emit("resumed", this);

		return this;
	}

	setRepeat(mode) {
		this.repeat = mode;

		this.emit("update", this.queue.currentTrack);

		return this;
	}

	/**
	 * If you want to update the whole player yourself, sends raw update player info to lavalink
	 */
	async update(updatePlayer) {
		const data = { ...updatePlayer, ...{ guildId: this.guildId, sessionId: this.node.sessionId } };
		await this.node.rest.updatePlayer(data);

		if (updatePlayer.playerOptions) {
			const options = updatePlayer.playerOptions;
			if (options.position) this.position = options.position;
			if (options.paused) this.paused = options.paused;
			if (options.filters) this.filters = options.filters;
			if (options.volume) this.volume = options.volume;
		}

		return this;
	}

	/**
	 * Remove all event listeners on this instance
	 */
	clean() {
		this.removeAllListeners();
		this.reset();

		return this;
	}

	/**
	 * Reset player.
	 */
	reset() {
		this.volume = 100;
		this.paused = false;
		this.position = 0;
		this.queue = new Queue(this);
		this.ping = 0;
		this.filters = {};
		this.textChannel = null;
		this.messageId = null;

		return this;
	}

	/**
	 * Destroys the player in remote lavalink side
	 */
	async destroyPlayer(disconnect = true) {
		this.clean();
		this.node.players.delete(this.guildId);

		if (disconnect) this.connection.disconnect();
		await this.node.rest.destroyPlayer(this.guildId);

		return this;
	}

	/**
	 * Sends server update to lavalink
	 */
	async sendServerUpdate() {
		try {
			await this.node.rest.updatePlayer({
				guildId: this.guildId,
				playerOptions: {
					voice: {
						token: this.connection.serverUpdate.token,
						endpoint: this.connection.serverUpdate.endpoint,
						sessionId: this.connection.sessionId,
					},
				},
			});
		} catch (error) {
			if (!this.connection.established) throw error;

			this.connection.disconnect();
			await Promise.allSettled([this.destroyPlayer(true)]);
		}
	}

	/**
	 * Handle player update data
	 */
	onPlayerUpdate(json) {
		const { position, ping } = json.state;

		this.position = position;
		this.ping = ping;

		if (position && this.queue.currentTrack.position !== position) {
			this.playing = true;
			this.queue.currentTrack.position = position;

			this.emit("update", this.queue.currentTrack);
		}
	}

	/**
	 * Handle player events received from Lavalink
	 * @param json JSON data from Lavalink
	 */
	onPlayerEvent(json) {
		switch (json.type) {
			case "TrackStartEvent":
				this.playing = true;
				this.queue.currentTrack.position = json.track.info.position;

				this.emit("start", _.clone(this.queue.currentTrack));
				break;
			case "TrackEndEvent":
				this.playing = false;

				this.emit("end", _.clone(this.queue.currentTrack), json.reason);
				break;
			case "TrackStuckEvent":
				this.emit("stuck", _.clone(this.queue.currentTrack));
				break;
			case "TrackExceptionEvent":
				this.emit("exception", _.clone(this.queue.currentTrack), json.exception);
				break;
			case "WebSocketClosedEvent":
				if (!this.connection.reconnecting) {
					if (!this.connection.moved) this.emit("closed", json);
					else this.connection.moved = false;
				}
				break;
			default:
				this.node.emit(
					"debug",
					this.node.name,
					`[Player] -> [Node] : Unknown Player Event Type ${json.type} | Guild: ${this.guildId}`,
				);
		}
	}
}

class Track {
	constructor(manager, data) {
		this.manager = manager;

		this.encoded = null;
		this.id = null;
		this.isSeekable = false;
		this.isStream = false;
		this.artists = [];
		this.length = 0;
		this.position = 0;
		this.title = "Неизвестный трек";
		this.url = null;
		this.image = null;
		this.sourceName = null;
		this.lyrics = null;

		this._patch(data);
	}

	_patch(data) {
		data = { ...data, ...data.info };

		if (!this.id && "identifier" in data) data.id = data.identifier;
		if (!this.artists.length && "author" in data) data.artists = [{ name: data.author, url: null, image: null }];
		if (!this.url && "uri" in data) data.url = data.uri;
		if (!this.image && "artworkUrl" in data) data.image = data.artworkUrl;

		for (const key in data) if (key in this) this[key] = data[key];

		data.artists = data.artists.map((artist) => {
			return { name: artist.name || null, url: artist.url || null, image: artist.image || null };
		});
	}

	get lavalinkData() {
		return {
			encoded: this.encoded,
			info: {
				identifier: this.id,
				isSeekable: this.isSeekable,
				isStream: this.isStream,
				author: this.artists.map((artist) => artist.name).join(", "),
				length: this.length,
				position: this.position,
				title: this.title,
				uri: this.url,
				artworkUrl: this.image,
				source: this.source,
			},
		};
	}

	async fetchLyrics({ force, sourceName = this.sourceName } = {}) {
		if (this.sourceName === "youtube" || this.isStream) return null;

		if (!this.lyrics || force) {
			if (sourceName === "yandexMusic") this.lyrics = await this.manager._fetchYandexMusicLyrics(this.id);

			if (!this.lyrics) {
				this.lyrics = await this.manager._fetchGeniusLyrics(
					`${this.artists.map((artist) => artist.name).join(", ")} - ${this.title}`,
				);
			}
		}

		return this.lyrics;
	}
}

class Queue extends Array {
	constructor(player) {
		super();

		this.player = player;
		this.position = 0;
	}

	get currentTrack() {
		return this.get(this.position);
	}

	get nextTracks() {
		return this.slice(this.position).concat(this.player.repeat === RepeatMode.queue ? this.previousTracks.reverse() : []);
	}

	get previousTracks() {
		return this.slice(0, this.position - 1).reverse();
	}

	add(track) {
		return this.push(track);
	}

	remove(num) {
		return this.splice(num - 1, 1);
	}

	set(num, track) {
		return this.splice(num - 1, 1, track);
	}

	get(num) {
		if (num < 1) return null;

		return this.at(num - 1);
	}

	shuffle() {
		const nextTracks = this.slice(this.position);

		for (let i = nextTracks.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[nextTracks[i], nextTracks[j]] = [nextTracks[j], nextTracks[i]];
		}

		nextTracks.forEach((track, index) => {
			this.set(this.position + index + 1, track);
		});

		return this;
	}

	get size() {
		return this.length;
	}
}

class Rest {
	/**
	 * @param node An instance of Node
	 * @param options The options to initialize this rest class
	 * @param options.name Name of this node
	 * @param options.url URL of Lavalink
	 * @param options.auth Credentials to access Lavalink
	 * @param options.secure Weather to use secure protocols or not
	 */
	constructor(node, options) {
		this.node = node;
		this.url = `${options.secure ? "https" : "http"}://${options.url}`;
		this.version = "/v4";
		this.auth = options.auth;
	}

	get sessionId() {
		return this.node.sessionId;
	}

	/**
	 * Search track by query
	 * @param {String} query Query
	 * @param {Array<String>} searchServices Array with search services. Available: "ytsearch", "spsearch", "ymsearch"
	 * @returns {Object}
	 */
	async searchTrack(query, searchServices = [SearchService.youtube]) {
		if (SPOTIFY_TRACK_REGEX.test(query)) {
			const trackId = query.match(SPOTIFY_TRACK_REGEX).groups.id;
			const spotifyTrack = await this.node.manager.fetchSpotify(`/tracks/${trackId}`);

			if (spotifyTrack.error) return { loadType: LoadType.EMPTY, data: null };

			return {
				loadType: LoadType.TRACK,
				data: this.node.manager.resolveSpotifyTrack(spotifyTrack),
			};
		}

		if (SPOTIFY_ALBUM_REGEX.test(query)) {
			const albumId = query.match(SPOTIFY_ALBUM_REGEX).groups.id;
			const spotifyAlbum = await this.node.manager.fetchSpotify(`/albums/${albumId}`);

			if (spotifyAlbum.error) return { loadType: LoadType.EMPTY, data: null };

			const tracks = spotifyAlbum.tracks.items;

			let nextPageURL = spotifyAlbum.tracks.next;
			while (nextPageURL) {
				const nextTracks = await this.node.manager.fetchSpotify(nextPageURL.slice("https://api.spotify.com/v1".length));

				tracks.push(...nextTracks.items.map(({ track }) => track));

				nextPageURL = nextTracks.next;
			}

			return {
				loadType: LoadType.PLAYLIST,
				data: {
					info: {
						name: spotifyAlbum.name,
						url: spotifyAlbum.external_urls.spotify,
						image: spotifyAlbum.images[0].url,
					},
					tracks: tracks
						.filter((track) => track?.type === "track" && track.name)
						.map((track) => this.node.manager.resolveSpotifyTrack({ album: spotifyAlbum, ...track })),
				},
			};
		}

		if (SPOTIFY_PLAYLIST_REGEX.test(query)) {
			const playlistId = query.match(SPOTIFY_PLAYLIST_REGEX).groups.id;
			const spotifyPlaylist = await this.node.manager.fetchSpotify(`/playlists/${playlistId}`);

			if (spotifyPlaylist.error || !spotifyPlaylist.public) {
				return { loadType: LoadType.EMPTY, data: null };
			}

			const tracks = spotifyPlaylist.tracks.items.map(({ track }) => track);

			let nextPageURL = spotifyPlaylist.tracks.next;
			while (nextPageURL) {
				const nextTracks = await this.node.manager.fetchSpotify(nextPageURL.slice("https://api.spotify.com/v1".length));

				tracks.push(...nextTracks.items.map(({ track }) => track));

				nextPageURL = nextTracks.next;
			}

			return {
				loadType: LoadType.PLAYLIST,
				data: {
					info: {
						name: spotifyPlaylist.name,
						url: spotifyPlaylist.external_urls.spotify,
						image: spotifyPlaylist.images[0].url,
					},
					tracks: tracks
						.filter((track) => track?.type === "track" && track.name)
						.map((track) => this.node.manager.resolveSpotifyTrack(track)),
				},
			};
		}

		if (YANDEXMUSIC_TRACK_REGEX.test(query)) {
			const trackId = query.match(YANDEXMUSIC_TRACK_REGEX).groups.id;
			const yandexMusicTrack = await this.node.manager.fetchYandexMusic(`/tracks/${trackId}`);

			if (yandexMusicTrack.error || !yandexMusicTrack.result.length || yandexMusicTrack.result[0].error) {
				return { loadType: LoadType.EMPTY, data: null };
			}

			return {
				loadType: LoadType.TRACK,
				data: this.node.manager.resolveYandexMusicTrack(yandexMusicTrack.result[0]),
			};
		}

		if (YANDEXMUSIC_ALBUM_REGEX.test(query)) {
			const albumId = query.match(YANDEXMUSIC_ALBUM_REGEX).groups.id;
			const yandexMusicAlbum = await this.node.manager.fetchYandexMusic(`/albums/${albumId}/with-tracks`);

			if (yandexMusicAlbum.error || !yandexMusicAlbum.result.available) return { loadType: LoadType.EMPTY, data: null };

			const tracks = yandexMusicAlbum.result.volumes.flat();

			return {
				loadType: LoadType.PLAYLIST,
				data: {
					info: {
						name: yandexMusicAlbum.result.title,
						url: `https://music.yandex.com/album/${yandexMusicAlbum.result.id}`,
						image: `https://${(yandexMusicAlbum.result.coverUri || yandexMusicAlbum.result.ogImage).replace(
							"%%",
							"1000x1000",
						)}`,
					},
					tracks: tracks.map((track) => this.node.manager.resolveYandexMusicTrack(track)),
				},
			};
		}

		if (YANDEXMUSIC_PLAYLIST_REGEX.test(query)) {
			const { id: playlistId, userId } = query.match(YANDEXMUSIC_PLAYLIST_REGEX).groups;
			const yandexMusicPlaylist = await this.node.manager.fetchYandexMusic(`/users/${userId}/playlists/${playlistId}`);

			if (yandexMusicPlaylist.error || !yandexMusicPlaylist.result.available) {
				return { loadType: LoadType.EMPTY, data: null };
			}

			const tracks = yandexMusicPlaylist.result.tracks;

			return {
				loadType: LoadType.PLAYLIST,
				data: {
					info: {
						name: yandexMusicPlaylist.result.title,
						url: `https://music.yandex.com/album/${yandexMusicPlaylist.result.id}`,
						image: `https://${yandexMusicPlaylist.result.ogImage.replace("%%", "1000x1000")}`,
					},
					tracks: tracks.map(({ track }) => this.node.manager.resolveYandexMusicTrack(track)),
				},
			};
		}

		const firstTryLoad = await this.resolve(query);
		if (firstTryLoad.loadType !== LoadType.EMPTY) return firstTryLoad;

		for (const service of searchServices.filter((service) => Object.values(SearchService).includes(service))) {
			if (service === SearchService.yandexMusic) {
				const yandexMusicSongs = await this.node.manager.fetchYandexMusic(
					`/search?text=${encodeURIComponent(query)}&type=track&page=0`,
				);
				if (yandexMusicSongs.result?.tracks?.results?.length) {
					return {
						loadType: LoadType.SEARCH,
						data: yandexMusicSongs.result.tracks.results.map((track) => this.node.manager.resolveYandexMusicTrack(track)),
					};
				}
			}
			if (service === SearchService.spotify) {
				const spotifySongs = await this.node.manager.fetchSpotify(`/search?q=${encodeURIComponent(query)}&type=track`);
				if (spotifySongs.tracks?.total) {
					return {
						loadType: LoadType.SEARCH,
						data: spotifySongs.tracks.items.map((track) => this.node.manager.resolveSpotifyTrack(track)),
					};
				}
			}

			const otherTracks = await this.resolve(`${service}:${query}`);
			if (otherTracks.loadType === LoadType.SEARCH) return otherTracks;
		}

		return { loadType: LoadType.EMPTY, data: null };
	}

	async findTrackYoutube(track) {
		const youtubeVideos = await this.resolve(
			`${SearchService.youtube}:${track.artists.map((artist) => artist.name).join(", ")} - ${track.title}`,
		);
		if (youtubeVideos.loadType !== LoadType.SEARCH) return null;

		return (
			youtubeVideos.data.find((video) => {
				return (
					// Find by author name
					track.artists.some(({ name }) => [name, `${name} - Topic`].includes(video.artists[0].name)) ||
					// Find by track length
					(video.length >= track.length - 2_000 && video.length <= track.length + 2_000)
				);
			}) ||
			youtubeVideos.data[0] ||
			null
		);
	}

	/**
	 * Resolve a track
	 * @param identifier Track ID
	 * @returns A promise that resolves to a Lavalink response
	 */
	async resolve(identifier) {
		const data = await this.fetch({
			endpoint: "/loadtracks",
			options: { params: { identifier } },
		});

		if (data.loadType === LoadType.SEARCH) {
			data.data = data.data.map((track) => new Track(this.node.manager, track));
		} else if (data.loadType === LoadType.PLAYLIST) {
			data.data.info.url ||= identifier;
			data.data.tracks = data.data.tracks.map((track) => new Track(this.node.manager, track));
		} else if (data.loadType === LoadType.TRACK) {
			data.data = new Track(this.node.manager, data.data);
		}

		return data;
	}

	/**
	 * Decode a track
	 * @param track Encoded track
	 * @returns Promise that resolves to a track
	 */
	decode(track) {
		return this.fetch({
			endpoint: "/decodetrack",
			options: { params: { track } },
		}).then((data) => new Track(this.node.manager, data));
	}

	/**
	 * Gets all the player with the specified sessionId
	 * @returns Promise that resolves to an array of Lavalink players
	 */
	async getPlayers() {
		return (
			(await this.fetch({
				endpoint: `/sessions/${this.sessionId}/players`,
				options: {},
			})) ?? []
		);
	}

	/**
	 * Gets all the player with the specified sessionId
	 * @returns Promise that resolves to an array of Lavalink players
	 */
	getPlayer(guildId) {
		return this.fetch({
			endpoint: `/sessions/${this.sessionId}/players/${guildId}`,
			options: {},
		});
	}

	/**
	 * Updates a Lavalink player
	 * @param data SessionId from Discord
	 * @returns Promise that resolves to a Lavalink player
	 */
	updatePlayer(data) {
		return this.fetch({
			endpoint: `/sessions/${this.sessionId}/players/${data.guildId}`,
			options: {
				method: "PATCH",
				params: { noReplace: data.noReplace?.toString() || "false" },
				headers: { "Content-Type": "application/json" },
				body: data.playerOptions,
			},
		});
	}

	/**
	 * Deletes a Lavalink player
	 * @param guildId guildId where this player is
	 */
	destroyPlayer(guildId) {
		return this.fetch({
			endpoint: `/sessions/${this.sessionId}/players/${guildId}`,
			options: { method: "DELETE" },
		});
	}

	/**
	 * Updates the session with a resume boolean and timeout
	 * @param resuming Whether resuming is enabled for this session or not
	 * @param timeout Timeout to wait for resuming
	 * @returns Promise that resolves to a Lavalink player
	 */
	updateSession(resuming, timeout) {
		return this.fetch({
			endpoint: `/sessions/${this.sessionId}`,
			options: {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: { resuming, timeout },
			},
		});
	}

	/**
	 * Gets the status of this node
	 * @returns Promise that resolves to a node stats response
	 */
	stats() {
		return this.fetch({
			endpoint: "/stats",
			options: {},
		});
	}

	/**
	 * Get routeplanner status from Lavalink
	 * @returns Promise that resolves to a routeplanner response
	 */
	getRoutePlannerStatus() {
		return this.fetch({
			endpoint: "/routeplanner/status",
			options: {},
		});
	}

	/**
	 * Release blacklisted IP address into pool of IPs
	 * @param address IP address
	 */
	unmarkFailedAddress(address) {
		return this.fetch({
			endpoint: "/routeplanner/free/address",
			options: {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: { address },
			},
		});
	}

	/**
	 * Get Lavalink info
	 */
	getLavalinkInfo() {
		return this.fetch({
			endpoint: "/info",
			options: {
				headers: { "Content-Type": "application/json" },
			},
		});
	}

	/**
	 * Make a request to Lavalink
	 * @param fetchOptions.endpoint Lavalink endpoint
	 * @param fetchOptions.options Options passed to fetch
	 */
	async fetch(fetchOptions) {
		const { endpoint, options } = fetchOptions;
		const headers = _.merge(
			{
				Authorization: this.auth,
				"User-Agent": this.node.manager.options.userAgent,
			},
			options.headers || {},
		);

		const url = new URL(`${this.url}${this.version}${endpoint}`);
		if (options.params) url.search = new URLSearchParams(options.params).toString();

		const abortController = new AbortController();
		const timeout = setTimeout(() => abortController.abort(), this.node.manager.options.restTimeout * 1e3);
		const method = options.method?.toUpperCase() || "GET";
		const finalFetchOptions = {
			method,
			headers,
			signal: abortController.signal,
		};

		if (!["GET", "HEAD"].includes(method) && options.body) finalFetchOptions.body = JSON.stringify(options.body);

		const request = await fetch(url.toString(), finalFetchOptions).finally(() => clearTimeout(timeout));
		if (!request.ok) {
			const response = await request.json().catch(() => null);

			if (!response?.message) throw new Error(`Rest request failed with response code: ${request.status}`);
			else throw new Error(`Rest request failed with response code: ${request.status} | message: ${response.message}`);
		}
		try {
			return await request.json();
		} catch {}
	}
}

class Node extends EventEmitter {
	/**
	 * @param manager Shoukaku instance
	 * @param options Options on creating this node
	 * @param options.name Name of this node
	 * @param options.url URL of Lavalink
	 * @param options.auth Credentials to access Lavalink
	 * @param options.secure Whether to use secure protocols or not
	 */
	constructor(manager, options) {
		super();

		this.manager = manager;
		this.players = new Map();
		this.rest = new Rest(this, options);
		this.name = options.name;
		this.version = "/v4";
		this.url = `${options.secure ? "wss" : "ws"}://${options.url}`;
		this.auth = options.auth;
		this.reconnects = 0;
		this.state = State.DISCONNECTED;
		this.stats = null;
		this.info = null;
		this.ws = null;
		this.sessionId = null;
		this.initialized = false;
		this.destroyed = false;
	}

	emit(name, ...args) {
		this.manager.emit(`node${_.capitalize(name)}`, this, ...args);

		return super.emit(name === "error" ? Symbol.for("nodejs.rejection") : name, ...args);
	}

	/**
	 * Penalties for load balancing
	 * @returns Penalty score
	 */
	get penalties() {
		let penalties = 0;
		if (!this.stats) return penalties;

		penalties += this.stats.players;
		penalties += Math.round(Math.pow(1.05, 100 * this.stats.cpu.systemLoad) * 10 - 10);

		if (this.stats.frameStats) {
			penalties += this.stats.frameStats.deficit;
			penalties += this.stats.frameStats.nulled * 2;
		}

		return penalties;
	}

	/**
	 * If we should clean this node
	 */
	get shouldClean() {
		return this.destroyed || this.reconnects >= this.manager.options.reconnectTries;
	}

	/**
	 * Connect to Lavalink
	 */
	connect() {
		if (!this.manager.id) throw new Error("Don't connect a node when the library is not yet ready");
		if (this.destroyed) {
			throw new Error("You can't re-use the same instance of a node once disconnected, please re-add the node again");
		}

		this.state = State.CONNECTING;
		const headers = {
			"Client-Name": this.manager.options.userAgent,
			"User-Agent": this.manager.options.userAgent,
			Authorization: this.auth,
			"User-Id": this.manager.id,
		};
		if (this.sessionId) headers["Resume-Key"] = this.sessionId;

		this.emit(
			"debug",
			`[Socket] -> [${this.name}] : Connecting ${this.url}, Version: ${this.version}, Trying to resume? ${!!this
				.sessionId}`,
		);
		if (!this.initialized) this.initialized = true;

		const url = new URL(`${this.url}${this.version}/websocket`);
		this.ws = new ws(url.toString(), { headers });
		this.ws.once("upgrade", (response) => this.open(response));
		this.ws.once("close", (...args) => this.close(...args));
		this.ws.on("error", (error) => this.error(error));
		this.ws.on("message", (data) => this.message(data).catch((error) => this.error(error)));
	}

	/**
	 * Disconnect from lavalink
	 * @param code Status code
	 * @param reason Reason for disconnect
	 */
	disconnect(code, reason) {
		if (this.destroyed) return;

		this.destroyed = true;
		this.state = State.DISCONNECTING;
		if (this.ws) this.ws.close(code, reason);
		else this.clean();
	}

	/**
	 * Handle connection open event from Lavalink
	 * @param response Response from Lavalink
	 */
	open(response) {
		const resumed = response.headers["session-resumed"] === "true";
		this.emit(
			"debug",
			`[Socket] <-> [${this.name}] : Connection Handshake Done! ${this.url} | Upgrade Headers Resumed: ${resumed}`,
		);
		this.reconnects = 0;
		this.state = State.NEARLY;
	}

	/**
	 * Handle message from Lavalink
	 * @param message JSON message
	 */
	async message(message) {
		if (this.destroyed) return;

		const json = JSON.parse(message);
		if (!json) return;

		this.emit("raw", json);
		switch (json.op) {
			case OpCode.STATS:
				this.emit("debug", `[Socket] <- [${this.name}] : Node Status Update | Server Load: ${this.penalties}`);
				this.stats = json;
				break;
			case OpCode.READY:
				this.sessionId = json.sessionId;
				const resumeByLibrary = this.initialized && this.players.size && this.manager.options.resumeByLibrary;
				if (!json.resumed && resumeByLibrary) {
					try {
						await this.resumeInternally();
					} catch (error) {
						this.error(error);
					}
				}

				this.state = State.CONNECTED;
				this.emit(
					"debug",
					`[Socket] -> [${this.name}] : Lavalink is ready! | Lavalink resume: ${
						json.resumed
					} | Lib resume: ${!!resumeByLibrary}`,
				);
				this.emit("ready", json.resumed || resumeByLibrary);

				if (this.manager.options.resume) {
					await this.rest.updateSession(this.manager.options.resume, this.manager.options.resumeTimeout);
					this.emit("debug", `[Socket] -> [${this.name}] : Resuming configured!`);
				}
				break;
			case OpCode.EVENT:
			case OpCode.PLAYER_UPDATE:
				const player = this.players.get(json.guildId);
				if (!player) return;

				if (json.op === OpCode.EVENT) player.onPlayerEvent(json);
				else player.onPlayerUpdate(json);

				break;
			default:
				this.emit("debug", `[Player] -> [Node] : Unknown Message OP ${json.op}`);
		}
	}

	/**
	 * Handle closed event from lavalink
	 * @param code Status close
	 * @param reason Reason for connection close
	 */
	close(code, reason) {
		this.emit("debug", `[Socket] <-/-> [${this.name}] : Connection Closed, Code: ${code || "Unknown Code"}`);
		this.emit("close", code, reason);

		if (this.shouldClean) this.clean();
		else this.reconnect();
	}

	/**
	 * To emit error events easily
	 * @param error error message
	 */
	error(error) {
		this.emit("error", error);
	}

	/**
	 * Destroys the websocket connection
	 */
	destroy(move, count = 0) {
		this.ws?.removeAllListeners();
		this.ws?.close();
		this.ws = null;
		this.sessionId = null;
		this.state = State.DISCONNECTED;
		if (!this.shouldClean) return;

		this.destroyed = true;
		this.emit("disconnect", move, count);
	}

	/**
	 * Cleans node
	 */
	async clean() {
		return this.destroy(false);
	}

	/**
	 * Reconnect to Lavalink
	 */
	async reconnect() {
		if (this.state === State.RECONNECTING) return;
		if (this.state !== State.DISCONNECTING) this.destroy(false);

		this.state = State.RECONNECTING;
		this.reconnects++;
		this.emit(
			"reconnecting",
			this.manager.options.reconnectTries - this.reconnects,
			this.manager.options.reconnectInterval,
		);
		this.emit(
			"debug",
			`[Socket] -> [${this.name}] : Reconnecting in ${this.manager.options.reconnectInterval} seconds. ${
				this.manager.options.reconnectTries - this.reconnects
			} tries left`,
		);

		await wait(this.manager.options.reconnectInterval * 1_000);
		this.connect();
	}

	/**
	 * Tries to resume the players internally
	 */
	async resumeInternally() {
		const playersWithData = [];
		const playersWithoutData = [];
		for (const player of this.players.values()) {
			if (player.connection.serverUpdate) playersWithData.push(player);
			else playersWithoutData.push(player);
		}

		await Promise.allSettled([
			...playersWithData.map((player) => player.resume()),
			...playersWithoutData.map((player) => this.manager.leaveVoiceChannel(player.guildId)),
		]);
	}
}

class Manager extends EventEmitter {
	/**
	 * @param options Options to pass to create this Shoukaku instance
	 * @param options.resume Whether to resume a connection on disconnect to Lavalink (Server Side) (Note: DOES NOT RESUME WHEN THE LAVALINK SERVER DIES)
	 * @param options.resumeTimeout Time to wait before lavalink starts to destroy the players of the disconnected client
	 * @param options.resumeByLibrary Whether to resume the players by doing it in the library side (Client Side) (Note: TRIES TO RESUME REGARDLESS OF WHAT HAPPENED ON A LAVALINK SERVER)
	 * @param options.reconnectTries Number of times to try and reconnect to Lavalink before giving up
	 * @param options.reconnectInterval Timeout before trying to reconnect
	 * @param options.restTimeout Time to wait for a response from the Lavalink REST API before giving up
	 * @param options.moveOnDisconnect Whether to move players to a different Lavalink node when a node disconnects
	 * @param options.userAgent User Agent to use when making requests to Lavalink
	 */
	constructor(options = {}) {
		super();

		this.options = _.merge({}, ManagerDefaultOptions, options);
		this.nodes = new Collection();
		this.connections = new Map();
		this.id = null;
		this.spotifyAccessTokenExpiredTimestamp = 0;
	}

	init(client, nodes) {
		this.client = client;
		this.id = client.user.id;

		for (const node of nodes) this.addNode(_.merge({}, NodeDefaultOptions, node));

		client.on("raw", (packet) => {
			if (!["VOICE_STATE_UPDATE", "VOICE_SERVER_UPDATE"].includes(packet.t)) return;

			const guildId = packet.d.guild_id;
			const connection = this.connections.get(guildId);
			if (!connection) return;

			if (packet.t === "VOICE_SERVER_UPDATE") {
				connection.setServerUpdate(packet.d);
				if (!connection.established) return;

				const player = this.players.get(guildId);
				if (!player) return;

				player.sendServerUpdate().catch((error) => this.emit("error", error));
				return;
			}

			if (packet.d.user_id !== this.id) return;
			connection.setStateUpdate(packet.d);
		});
	}

	/**
	 * Get a list of players
	 * @returns A map of guild IDs and players
	 * @readonly
	 */
	get players() {
		const players = new Map();
		for (const node of this.nodes.values()) {
			for (const [id, player] of node.players) players.set(id, player);
		}

		return players;
	}

	/**
	 * Gets the Lavalink node the least penalty score
	 * @returns A Lavalink node or undefined if there are no nodes ready
	 */
	get idealNode() {
		return this.nodes
			.filter((node) => node.state === State.CONNECTED)
			.sort((a, b) => a.penalties - b.penalties)
			.first();
	}

	/**
	 * Add a Lavalink node to the pool of available nodes
	 * @param options.name Name of this node
	 * @param options.url URL of Lavalink
	 * @param options.auth Credentials to access Lavalink
	 * @param options.secure Whether to use secure protocols or not
	 */
	addNode(options) {
		const node = new Node(this, options);
		node.connect();

		this.nodes.set(node.name, node);
		return node;
	}

	/**
	 * Remove a Lavalink node from the pool of available nodes
	 * @param name Name of the node
	 * @param reason Reason of removing the node
	 */
	removeNode(name, reason = "Remove node executed") {
		const node = this.nodes.get(name);
		if (!node) return false;

		node.disconnect(1_000, reason);
		return node;
	}

	/**
	 * Joins a voice channel
	 * @param options.guildId GuildId in which the ChannelId of the voice channel is located
	 * @param options.shardId ShardId to track where this should send on sharded websockets, put 0 if you are unsharded
	 * @param options.channelId ChannelId of the voice channel you want to connect to
	 * @param options.node Node to connect
	 * @param options.deaf Optional boolean value to specify whether to deafen or undeafen the current bot user
	 * @param options.mute Optional boolean value to specify whether to mute or unmute the current bot user
	 * @returns The created player
	 */
	async joinVoiceChannel(options) {
		if (this.players.has(options.guildId)) return this.players.get(options.guildId);

		const connection = new Connection(this, options);

		this.connections.set(connection.guildId, connection);
		try {
			await connection.connect();
		} catch (error) {
			this.connections.delete(connection.guildId);
			throw error;
		}

		try {
			const player = new Player(options.node, connection);

			await player.sendServerUpdate();
			options.node.players.set(player.guildId, player);

			connection.established = true;
			return player;
		} catch (error) {
			connection.disconnect();
			throw error;
		}
	}

	/**
	 * Leaves a voice channel
	 * @param guildId The id of the guild you want to delete
	 * @returns The destroyed / disconnected player or undefined if none
	 */
	async leaveVoiceChannel(guildId) {
		const connection = this.connections.get(guildId);
		if (connection) connection.disconnect();

		const player = this.players.get(guildId);
		if (player) await player.destroyPlayer(true);

		return player;
	}

	async fetchLyrics(query) {
		return this._fetchGeniusLyrics(query);
	}

	async _fetchYandexMusicLyrics(trackId) {
		const lyrics = await this.fetchYandexMusic(`/tracks/${trackId}/supplement`);
		if (lyrics.result?.lyrics?.fullLyrics) {
			return {
				sourceName: "yandexMusic",
				lyrics: lyrics.result?.lyrics?.fullLyrics.trim(),
			};
		}

		return null;
	}

	async _fetchGeniusLyrics(query) {
		const searchData = await fetch(`https://api.genius.com/search?q=${encodeURIComponent(query)}`, {
			headers: { Authorization: `Bearer ${process.env.GeniusAccessToken}` },
		}).then((data) => data.json());
		const lyricsData = searchData.response?.hits.filter((hit) => hit?.result.url.endsWith("-lyrics"))[0]?.result;

		if (lyricsData) {
			const $ = await fetch(lyricsData.url)
				.then((data) => data.text())
				.then(cheerio.load);

			return {
				sourceName: "genius",
				url: lyricsData.url,
				artist: {
					name: lyricsData.primary_artist.name,
					url: lyricsData.primary_artist.url,
					image: lyricsData.primary_artist.image_url,
				},
				title: lyricsData.title.replace(/[\u200B-\u200D\uFEFF]/g, "").trim(),
				image: lyricsData.header_image_url,
				lyrics: $("[data-lyrics-container=true]").find("br").replaceWith("\n").end().text().trim(),
			};
		}

		return null;
	}

	async fetchSpotify(endpoint, fetchOptions = {}) {
		if (this.spotifyAccessTokenExpiredTimestamp < Date.now()) {
			const { expires_in, access_token } = await fetch("https://accounts.spotify.com/api/token", {
				method: "POST",
				body: new URLSearchParams({
					grant_type: "client_credentials",
					client_id: process.env.SpotifyClientId,
					client_secret: process.env.SpotifyClientSecret,
				}),
			}).then((data) => data.json());

			this.spotifyAccessTokenExpiredTimestamp = Date.now() + expires_in * 1_000;
			process.env.SpotifyAccessToken = access_token;
		}

		return fetch(
			`https://api.spotify.com/v1${endpoint}`,
			_.merge(
				{
					headers: {
						Authorization: `Bearer ${process.env.SpotifyAccessToken}`,
						"Accept-Language": "ru;q=1, en;q=0.9, *;q=0.8",
					},
				},
				fetchOptions,
			),
		).then((data) => data.json());
	}

	resolveSpotifyTrack(spotifyTrack) {
		return new Track(this, {
			id: spotifyTrack.id,
			title: spotifyTrack.name,
			isSeekable: true,
			artists: spotifyTrack.artists.map((artist) => {
				return {
					name: artist.name,
					url: artist.external_urls.spotify,
					image: null,
				};
			}),
			url: spotifyTrack.external_urls.spotify,
			length: spotifyTrack.duration_ms,
			image: spotifyTrack.album.images[0].url,
			sourceName: "spotify",
		});
	}

	fetchYandexMusic(endpoint, fetchOptions = {}) {
		return fetch(
			`https://api.music.yandex.net${endpoint}`,
			_.merge(
				{
					headers: {
						Authorization: `OAuth ${process.env.YandexMusicKey}`,
					},
				},
				fetchOptions,
			),
		).then((data) => data.json());
	}

	resolveYandexMusicTrack(yandexMusicTrack) {
		return new Track(this, {
			id: yandexMusicTrack.id,
			title: yandexMusicTrack.title,
			isSeekable: false,
			artists: yandexMusicTrack.artists.map((artist) => {
				return {
					name: artist.name,
					url: `https://music.yandex.com/artist/${artist.id}`,
					image: artist.cover ? `https://${artist.cover.uri.replace("%%", "1000x1000")}` : null,
				};
			}),
			url: `https://music.yandex.com/album/${yandexMusicTrack.albums[0].id}/track/${yandexMusicTrack.id}`,
			length: yandexMusicTrack.durationMs,
			image: `https://${(yandexMusicTrack.coverUri || yandexMusicTrack.ogImage).replace("%%", "1000x1000")}`,
			sourceName: "yandexMusic",
		});
	}

	/**
	 * Cleans the disconnected lavalink node
	 * @param node The node to clean
	 * @param args Additional arguments for Shoukaku to emit
	 * @returns A Lavalink node or undefined
	 */
	clean(node, ...args) {
		node.removeAllListeners();
		this.nodes.delete(node.name);
		this.emit("disconnect", node.name, ...args);
	}
}

module.exports = {
	State,
	VoiceState,
	OpCode,
	LoadType,
	TrackEndReason,
	SearchService,
	RepeatMode,
	Connection,
	Node,
	Player,
	Track,
	Rest,
	Manager,
};
