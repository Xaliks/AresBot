"use strict";

const { EventEmitter, once } = require("node:events");
const { Collection } = require("discord.js");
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

const TrackDefaultOptions = {
	encoded: null,
	info: {
		identifier: null,
		isSeekable: false,
		artists: [],
		length: 0,
		isStream: false,
		position: 0,
		title: null,
		uri: null,
		artworkUrl: null,
		isrc: null,
		sourceName: null,
	},
	lyrics: null,
	requestedBy: null,
	requestedTimestamp: null,
};

function wait(ms) {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

const SPOTIFY_TRACK_REGEX = /(spotify:track:|(?:https?:\/\/)?(?:www\.)?open\.spotify\.com\/track\/)(?<id>[a-zA-Z0-9]{22})/;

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
		this.queue = new Queue();
		this.ping = 0;
		this.filters = {};
		this.textChannel = null;
		this.playerMessage = null;
	}

	emit(name, ...args) {
		this.node.manager.emit(`player${_.capitalize(name)}`, this, ...args);

		return super.emit(name, ...args);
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
	 * @param playable.track Encoded track
	 * @param playable.addToQueue
	 * @param playable.requestedBy Discord user
	 * @param playable.textChannel Discord channel
	 * @param playable.options Options for playing this track
	 */
	async playTrack(playable) {
		let track = playable.track;
		const playerOptions = {
			encodedTrack: track.encoded,
		};

		if (playable.options) {
			const { pause, startTime, endTime, volume, filters } = playable.options;
			if (pause) playerOptions.paused = pause;
			if (startTime) playerOptions.position = startTime;
			if (endTime) playerOptions.endTime = endTime;
			if (volume) playerOptions.volume = volume;
			if (filters) playerOptions.filters = filters;
		}

		if (playable.addToQueue ?? true) {
			track = this.queue.add({
				...track,
				requestedTimestamp: Date.now(),
				requestedBy: playable.requestedBy,
			});
		}

		if (playable.textChannel) this.textChannel = playable.textChannel;

		if (!this.playing) {
			if (track.info.sourceName !== "youtube" && (playable.fetchLyrics ?? true)) {
				this.node.manager
					.fetchLyrics(track.info.artists.join(" & "), track.info.title)
					.then((lyrics) => (track.lyrics = lyrics));
			}

			if (playerOptions.paused) this.paused = playerOptions.paused;
			if (playerOptions.position) this.position = playerOptions.position;
			if (playerOptions.volume) this.volume = playerOptions.volume;
			if (playerOptions.filters) this.filters = { ...this.filters, ...playerOptions.filters };

			await this.node.rest.updatePlayer({
				guildId: this.guildId,
				noReplace: playable.options?.noReplace ?? false,
				playerOptions,
			});
		}

		return this;
	}

	/**
	 * Stop the currently playing track
	 */
	async stopTrack() {
		this.position = 0;
		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { encodedTrack: null },
		});

		return this;
	}

	/**
	 * Pause or unpause the currently playing track
	 * @param paused Boolean value to specify whether to pause or unpause the current bot user
	 */
	async setPaused(paused = true) {
		this.paused = paused;
		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { paused },
		});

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

		return this;
	}

	/**
	 * Sets the global volume of the player
	 * @param options.volume Target volume 0-1000
	 * @param options.filterVolume Target filter volume 0.0-0.5
	 */
	async setVolume({ volume, filterVolume }) {
		if (typeof volume === "number") this.volume = volume;
		if (typeof filterVolume === "number") this.filters.volume = filterVolume;

		await this.node.rest.updatePlayer({
			guildId: this.guildId,
			playerOptions: { volume: this.volume, filters: this.filters },
		});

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
		this.queue = new Queue();
		this.ping = 0;
		this.filters = {};
		this.textChannel = null;
		this.playerMessage = null;

		return this;
	}

	/**
	 * Destroys the player in remote lavalink side
	 */
	async destroyPlayer(disconnect = true) {
		this.node.players.delete(this.guildId);
		this.clean();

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

		this.playing = true;
		this.position = position;
		this.ping = ping;

		if (position) {
			this.queue.currentTrack.info.position = position;

			this.emit("update", this.queue.currentTrack);
		}
	}

	/**
	 * Handle player events received from Lavalink
	 * @param json JSON data from Lavalink
	 */
	onPlayerEvent(json) {
		if (json.type === "TrackStartEvent") ++this.queue.position;

		switch (json.type) {
			case "TrackStartEvent":
				this.emit("start", this.queue.currentTrack);
				break;
			case "TrackEndEvent":
				this.playing = false;
				this.emit("end", this.queue.currentTrack);
				if (this.queue.size > this.queue.position) {
					this.playTrack({ track: this.queue.nextTracks(1)[0], addToQueue: false });
				} else this.emit("queueEnd", this.queue);
				break;
			case "TrackStuckEvent":
				this.emit("stuck", this.queue.currentTrack);
				break;
			case "TrackExceptionEvent":
				this.emit("exception", this.queue.currentTrack, json.exception);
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

class Queue extends Array {
	constructor(...args) {
		super(...args);

		this.position = 0;
	}

	get currentTrack() {
		return this.get(this.position);
	}

	add(track) {
		const mergedTrack = _.merge({}, TrackDefaultOptions, track);

		this.push(mergedTrack);

		return mergedTrack;
	}

	remove(num) {
		return this.splice(num - 1, 1);
	}

	set(num, track) {
		return this.splice(num - 1, 1, _.merge({}, TrackDefaultOptions, track));
	}

	get(num) {
		if (num < 1) return null;

		return this.at(num - 1);
	}

	get size() {
		return this.length;
	}

	nextTracks() {
		return this.slice(this.position);
	}
}

class Rest {
	/**
	 * @param node An instance of Node
	 * @param options The options to initialize this rest class
	 * @param options.name Name of this node
	 * @param options.url URL of Lavalink
	 * @param options.auth Credentials to access Lavalnk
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

	async searchTrack(query) {
		if (SPOTIFY_TRACK_REGEX.test(query)) {
			const trackId = query.match(SPOTIFY_TRACK_REGEX).groups.id;
			const spotifyTrack = await this.node.manager.fetchSpotify(`/tracks/${trackId}`);

			if (spotifyTrack.error) return { loadType: LoadType.EMPTY, data: null };

			return this.resolveSpotifyTrack(spotifyTrack);
		}

		const firstTryLoad = await this.resolve(query);
		if (firstTryLoad.loadType !== LoadType.EMPTY) return firstTryLoad;

		const spotifySongs = await this.node.manager.fetchSpotify(`/search?q=${encodeURIComponent(query)}&type=track&limit=1`);
		if (spotifySongs.tracks?.total) return this.resolveSpotifyTrack(spotifySongs.tracks.items[0]);

		return this.resolve(`ytsearch:${query}`);
	}

	async resolveSpotifyTrack(track) {
		const youtubeVideos = await this.resolve(
			`ytsearch:${track.artists.map((artist) => artist.name).join(", ")} - ${track.name}`,
		);
		if (youtubeVideos.loadType !== LoadType.SEARCH) {
			return {
				loadType: LoadType.ERROR,
				data: { message: "Could not find the track.", severity: "common", cause: "" },
			};
		}

		const closestTrack =
			youtubeVideos.data.find(({ info }) => {
				return (
					// Find by author name
					track.artists.some(({ name }) => [name, `${name} - Topic`].includes(info.artists[0])) ||
					// Find by track length
					(info.duration >= track.duration_ms - 2_000 && info.duration <= track.duration_ms + 2_000)
				);
			}) || youtubeVideos.data[0];

		return {
			loadType: LoadType.TRACK,
			data: {
				encoded: closestTrack.encoded,
				info: {
					identifier: track.id,
					isSeekable: true,
					artists: track.artists.map((artist) => artist.name),
					length: closestTrack.info.length,
					isStream: false,
					position: 0,
					title: track.name,
					uri: track.external_urls.spotify,
					artworkUrl: track.album.images[0].url,
					isrc: track.external_ids.isrc,
					sourceName: "spotify",
				},
			},
		};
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
			data.data = data.data.map((track) => {
				track.info.artists = [track.info.author];
				delete track.info.author;

				return track;
			});
		} else if (data.loadType === LoadType.PLAYLIST) {
			data.data.tracks = data.data.tracks.map((track) => {
				track.info.artists = [track.info.author];
				delete track.info.author;

				return track;
			});
		} else if (data.loadType === LoadType.TRACK) {
			data.data.info.artists = [data.data.info.author];
			delete data.data.author;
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
		});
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
	async destroyPlayer(guildId) {
		const options = {
			endpoint: `/sessions/${this.sessionId}/players/${guildId}`,
			options: { method: "DELETE" },
		};
		await this.fetch(options);
	}

	/**
	 * Updates the session with a resume boolean and timeout
	 * @param resuming Whether resuming is enabled for this session or not
	 * @param timeout Timeout to wait for resuming
	 * @returns Promise that resolves to a Lavalink player
	 */
	updateSession(resuming, timeout) {
		const options = {
			endpoint: `/sessions/${this.sessionId}`,
			options: {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: { resuming, timeout },
			},
		};
		return this.fetch(options);
	}

	/**
	 * Gets the status of this node
	 * @returns Promise that resolves to a node stats response
	 */
	stats() {
		const options = {
			endpoint: "/stats",
			options: {},
		};
		return this.fetch(options);
	}

	/**
	 * Get routeplanner status from Lavalink
	 * @returns Promise that resolves to a routeplanner response
	 */
	getRoutePlannerStatus() {
		const options = {
			endpoint: "/routeplanner/status",
			options: {},
		};
		return this.fetch(options);
	}

	/**
	 * Release blacklisted IP address into pool of IPs
	 * @param address IP address
	 */
	async unmarkFailedAddress(address) {
		const options = {
			endpoint: "/routeplanner/free/address",
			options: {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: { address },
			},
		};
		await this.fetch(options);
	}

	/**
	 * Get Lavalink info
	 */
	getLavalinkInfo() {
		const options = {
			endpoint: "/info",
			options: {
				headers: { "Content-Type": "application/json" },
			},
		};
		return this.fetch(options);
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
	 * @param options.auth Credentials to access Lavalnk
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

		return super.emit(name, ...args);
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
		this.ws.on("error", (error) => this.emit("error", error));
		this.ws.on("message", (data) => this.message(data).catch((error) => this.emit("error", error)));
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
						this.emit("error", error);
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
	 * @param options.auth Credentials to access Lavalnk
	 * @param options.secure Whether to use secure protocols or not
	 */
	addNode(options) {
		const node = new Node(this, options);
		node.connect();
		this.nodes.set(node.name, node);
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
	}

	/**
	 * Joins a voice channel
	 * @param options.guildId GuildId in which the ChannelId of the voice channel is located
	 * @param options.shardId ShardId to track where this should send on sharded websockets, put 0 if you are unsharded
	 * @param options.channelId ChannelId of the voice channel you want to connect to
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
			const node = this.idealNode;
			if (!node) throw new Error("Can't find any nodes to connect on");

			const player = new Player(node, connection);

			await player.sendServerUpdate();
			node.players.set(player.guildId, player);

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

	async fetchLyrics(author, title) {
		const searchData = await fetch(`https://api.genius.com/search?q=${encodeURIComponent(`${title} by ${author}`)}`, {
			headers: { Authorization: `Bearer ${process.env.GeniusAccessToken}` },
		}).then((data) => data.json());
		const lyricsData = searchData.response?.hits.filter(
			(hit) =>
				hit?.result.url.endsWith("-lyrics") &&
				hit.result.full_title
					.replace(/[\u200B-\u200D\uFEFF]/g, "")
					.toLowerCase()
					.trim()
					.includes(title.replace(/[\u200B-\u200D\uFEFF]/g, "").toLowerCase()),
		)[0]?.result;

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
					imageUrl: lyricsData.primary_artist.image_url,
				},
				title: lyricsData.title.replace(/[\u200B-\u200D\uFEFF]/g, "").trim(),
				imageUrl: lyricsData.header_image_url,
				// eslint-disable-next-line quotes
				lyrics: $('[data-lyrics-container="true"]').first().find("br").replaceWith("\n").end().text().trim(),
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
				{},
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
	Connection,
	Node,
	Player,
	Rest,
	Manager,
};
