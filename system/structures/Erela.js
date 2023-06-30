"use strict";

const { Collection } = require("discord.js");
const { EventEmitter } = require("events");
const ws = require("ws");
const undici = require("undici");

const TRACK_SYMBOL = Symbol("track");
const UNRESOLVED_TRACK_SYMBOL = Symbol("unresolved");
const SIZES = ["0", "1", "2", "3", "default", "mqdefault", "hqdefault", "maxresdefault"];
const REQUIRED_KEYS = ["event", "guildId", "op", "sessionId"];

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The main hub for interacting with Lavalink and using Erela.JS,
 */
class Manager extends EventEmitter {
	static DEFAULT_SOURCES = {
		"youtube music": "ytmsearch",
		youtube: "ytsearch",
		soundcloud: "scsearch",
	};

	/** The map of players. */
	players = new Collection();
	/** The map of nodes. */
	nodes = new Collection();
	/** The options that were set. */
	options;
	initiated = false;

	/** Returns the least used Nodes. */
	get leastUsedNodes() {
		return this.nodes.filter((node) => node.connected).sort((a, b) => b.calls - a.calls);
	}

	/** Returns the least system load Nodes. */
	get leastLoadNodes() {
		return this.nodes
			.filter((node) => node.connected)
			.sort((a, b) => {
				const aload = a.stats.cpu ? (a.stats.cpu.systemLoad / a.stats.cpu.cores) * 100 : 0;
				const bload = b.stats.cpu ? (b.stats.cpu.systemLoad / b.stats.cpu.cores) * 100 : 0;
				return aload - bload;
			});
	}

	/**
	 * Initiates the Manager class.
	 * @param options
	 */
	constructor(options) {
		super();

		Player.init(this);
		Node.init(this);
		TrackUtils.init(this);

		if (options.trackPartial) {
			TrackUtils.setTrackPartial(options.trackPartial);
			delete options.trackPartial;
		}

		this.options = {
			plugins: [],
			nodes: [{ identifier: "default", host: "localhost" }],
			shards: 1,
			autoPlay: true,
			clientName: "erela.js",
			defaultSearchPlatform: "youtube",
			...options,
		};

		if (this.options.nodes) {
			for (const nodeOptions of this.options.nodes) new Node(nodeOptions);
		}
	}

	/**
	 * Initiates the Manager.
	 * @param clientId
	 */
	init(clientId) {
		if (this.initiated) return this;

		if (typeof clientId !== "undefined") this.options.clientId = clientId;

		for (const node of this.nodes.values()) {
			try {
				node.connect();
			} catch (err) {
				this.emit("nodeError", node, err);
			}
		}

		this.initiated = true;
		return this;
	}

	/**
	 * Searches the enabled sources based off the URL or the `source` property.
	 * @param query
	 * @param requester
	 * @returns The search result.
	 */
	async search(query, requester) {
		const node = this.leastUsedNodes.first();
		if (!node) throw new Error("No available nodes.");

		const _query = typeof query === "string" ? { query } : query;
		const _source = Manager.DEFAULT_SOURCES[_query.source ?? this.options.defaultSearchPlatform] ?? _query.source;
		let search = _query.query;
		if (!/^https?:\/\//.test(search)) {
			search = `${_source}:${search}`;
		}

		const res = await node.makeRequest(`/loadtracks?identifier=${encodeURIComponent(search)}`);
		if (!res) throw new Error("Query not found.");

		const result = {
			loadType: res.loadType,
			exception: res.exception ?? null,
			tracks: res.tracks.map((track) => TrackUtils.build(track, requester)),
		};
		if (result.loadType === "PLAYLIST_LOADED") {
			result.playlist = {
				name: res.playlistInfo.name,
				selectedTrack:
					res.playlistInfo.selectedTrack === -1
						? null
						: TrackUtils.build(res.tracks[res.playlistInfo.selectedTrack], requester),
				duration: result.tracks.reduce((acc, cur) => acc + (cur.duration || 0), 0),
			};
		}

		return result;
	}

	/**
	 * Decodes the base64 encoded tracks and returns a TrackData array.
	 * @param tracks
	 */
	async decodeTracks(tracks) {
		const node = this.nodes.first();
		if (!node) throw new Error("No available nodes.");

		const res = await node.makeRequest("/decodetracks", (r) => {
			r.method = "POST";
			r.body = JSON.stringify(tracks);
			r.headers["Content-Type"] = "application/json";
		});
		if (!res) throw new Error("No data returned from query.");

		return res;
	}

	/**
	 * Decodes the base64 encoded track and returns a TrackData.
	 * @param track
	 */
	async decodeTrack(track) {
		const res = await this.decodeTracks([track]);
		return res[0];
	}

	/**
	 * Creates a player or returns one if it already exists.
	 * @param options
	 */
	create(options) {
		if (this.players.has(options.guild)) return this.players.get(options.guild);

		return new Player(options);
	}

	/**
	 * Returns a player or undefined if it does not exist.
	 * @param guild
	 */
	get(guild) {
		return this.players.get(guild);
	}

	/**
	 * Destroys a player if it exists.
	 * @param guild
	 */
	destroy(guild) {
		this.players.delete(guild);
	}

	/**
	 * Creates a node or returns one if it already exists.
	 * @param options
	 */
	createNode(options) {
		if (this.nodes.has(options.identifier || options.host)) {
			return this.nodes.get(options.identifier || options.host);
		}
		return new Node(options);
	}

	/**
	 * Destroys a node if it exists.
	 * @param identifier
	 */
	destroyNode(identifier) {
		const node = this.nodes.get(identifier);
		if (!node) {
			return;
		}
		node.destroy();
		this.nodes.delete(identifier);
	}

	/**
	 * Sends voice data to the Lavalink server.
	 * @param data
	 */
	updateVoiceState(data) {
		if ("t" in data && !["VOICE_STATE_UPDATE", "VOICE_SERVER_UPDATE"].includes(data.t)) return;

		const update = "d" in data ? data.d : data;
		if (!update || (!("token" in update) && !("session_id" in update))) return;

		const player = this.players.get(update.guild_id);
		if (!player) return;

		if ("token" in update) {
			/* voice server update */
			player.voiceState.event = update;
		} else {
			/* voice state update */
			if (update.user_id !== this.options.clientId) {
				return;
			}
			if (update.channel_id) {
				if (player.voiceChannel !== update.channel_id) {
					/* we moved voice channels. */
					this.emit("playerMove", player, player.voiceChannel, update.channel_id);
				}
				player.voiceState.sessionId = update.session_id;
				player.voiceChannel = update.channel_id;
			} else {
				/* player got disconnected. */
				this.emit("playerDisconnect", player, player.voiceChannel);
				player.voiceChannel = null;
				player.voiceState = Object.assign({});
				player.pause(true);
			}
		}

		if (REQUIRED_KEYS.every((key) => key in player.voiceState)) {
			player.node.send(player.voiceState);
		}
	}
}

class Node {
	options;
	/** The socket for the node. */
	socket = null;
	/** The HTTP pool used for rest calls. */
	http;
	/** The amount of rest calls the node has made. */
	calls = 0;
	/** The stats for the node. */
	stats;
	manager;
	static _manager;
	reconnectTimeout;
	reconnectAttempts = 1;

	/** Returns if connected to the Node. */
	get connected() {
		if (!this.socket) {
			return false;
		}
		return this.socket.readyState === ws.OPEN;
	}

	/** Returns the address for this node. */
	get address() {
		return `${this.options.host}:${this.options.port}`;
	}

	/** @hidden */
	static init(manager) {
		this._manager = manager;
	}

	/**
	 * Creates an instance of Node.
	 * @param options
	 */
	constructor(options) {
		this.options = options;
		if (!this.manager) this.manager = Node._manager;

		if (!this.manager) {
			throw new RangeError("Manager has not been initiated.");
		}

		this.options = {
			port: 2333,
			password: "youshallnotpass",
			secure: false,
			retryAmount: 5,
			retryDelay: 30e3,
			...options,
		};
		if (this.options.secure) {
			this.options.port = 443;
		}
		this.http = new undici.Pool(`http${this.options.secure ? "s" : ""}://${this.address}`, this.options.poolOptions);
		this.options.identifier = options.identifier || options.host;
		this.stats = {
			players: 0,
			playingPlayers: 0,
			uptime: 0,
			memory: {
				free: 0,
				used: 0,
				allocated: 0,
				reservable: 0,
			},
			cpu: {
				cores: 0,
				systemLoad: 0,
				lavalinkLoad: 0,
			},
			frameStats: {
				sent: 0,
				nulled: 0,
				deficit: 0,
			},
		};
		this.manager.nodes.set(this.options.identifier, this);
		this.manager.emit("nodeCreate", this);
	}

	/** Connects to the Node. */
	connect() {
		if (this.connected) {
			return;
		}
		const headers = {
			Authorization: this.options.password,
			"Num-Shards": String(this.manager.options.shards),
			"User-Id": this.manager.options.clientId,
			"Client-Name": this.manager.options.clientName,
		};
		this.socket = new ws.WebSocket(`ws${this.options.secure ? "s" : ""}://${this.address}`, { headers });
		this.socket.on("open", this.open.bind(this));
		this.socket.on("close", this.close.bind(this));
		this.socket.on("message", this.message.bind(this));
		this.socket.on("error", this.error.bind(this));
	}

	/** Destroys the Node and all players connected with it. */
	destroy() {
		if (!this.connected) {
			return;
		}
		const players = this.manager.players.filter((p) => p.node === this);
		if (players.size) players.forEach((p) => p.destroy());
		this.socket.close(1000, "destroy");
		this.socket.removeAllListeners();
		this.socket = null;
		this.reconnectAttempts = 1;
		clearTimeout(this.reconnectTimeout);
		this.manager.emit("nodeDestroy", this);
		this.manager.destroyNode(this.options.identifier);
	}

	/**
	 * Makes an API call to the Node
	 * @param endpoint The endpoint that we will make the call to
	 * @param modify Used to modify the request before being sent
	 * @returns The returned data
	 */
	async makeRequest(endpoint, modify) {
		const options = {
			path: `/${endpoint.replace(/^\//gm, "")}`,
			method: "GET",
			headers: {
				Authorization: this.options.password,
			},
			headersTimeout: this.options.requestTimeout,
		};
		modify?.(options);
		const request = await this.http.request(options);
		this.calls++;
		return request.body.json();
	}

	/**
	 * Sends data to the Node.
	 * @param data
	 */
	async send(data) {
		if (!this.connected) {
			return false;
		}
		if (!data || !JSON.stringify(data).startsWith("{")) {
			return false;
		}
		this.socket.send(JSON.stringify(data), (error) => {
			if (error) throw error;
		});
	}

	reconnect() {
		this.reconnectTimeout = setTimeout(() => {
			if (this.reconnectAttempts >= this.options.retryAmount) {
				const error = new Error(`Unable to connect after ${this.options.retryAmount} attempts.`);
				this.manager.emit("nodeError", this, error);
				return this.destroy();
			}
			this.socket.removeAllListeners();
			this.socket = null;
			this.manager.emit("nodeReconnect", this);
			this.connect();
			this.reconnectAttempts++;
		}, this.options.retryDelay);
	}

	open() {
		if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);

		this.manager.emit("nodeConnect", this);
	}

	close(code, reason) {
		this.manager.emit("nodeDisconnect", this, { code, reason });
		if (code !== 1000 || reason !== "destroy") {
			this.reconnect();
		}
	}

	error(error) {
		if (!error) {
			return;
		}
		this.manager.emit("nodeError", this, error);
	}

	message(d) {
		if (Array.isArray(d)) {
			d = Buffer.concat(d);
		} else if (d instanceof ArrayBuffer) {
			d = Buffer.from(d);
		}
		const payload = JSON.parse(d.toString());
		if (!payload.op) {
			return;
		}
		this.manager.emit("nodeRaw", payload);
		switch (payload.op) {
			case "stats":
				delete payload.op;
				this.stats = { ...payload };
				break;
			case "playerUpdate":
				const player = this.manager.players.get(payload.guildId);
				if (player) {
					player.position = payload.state.position || 0;
				}
				break;
			case "event":
				this.handleEvent(payload);
				break;
			case "ready":
				break;
			default:
				this.manager.emit("nodeError", this, new Error(`Unexpected op "${payload.op}" with data:`, payload));
		}
	}

	handleEvent(payload) {
		if (!payload.guildId) {
			return;
		}
		const player = this.manager.players.get(payload.guildId);
		if (!player) {
			return;
		}
		const track = player.queue.current;
		const type = payload.type;
		if (payload.type === "TrackStartEvent") {
			this.trackStart(player, track, payload);
		} else if (payload.type === "TrackEndEvent") {
			this.trackEnd(player, track, payload);
		} else if (payload.type === "TrackStuckEvent") {
			this.trackStuck(player, track, payload);
		} else if (payload.type === "TrackExceptionEvent") {
			this.trackError(player, track, payload);
		} else if (payload.type === "WebSocketClosedEvent") {
			this.socketClosed(player, payload);
		} else {
			const error = new Error(`Node#event unknown event '${type}'.`);
			this.manager.emit("nodeError", this, error);
		}
	}

	trackStart(player, track, payload) {
		player.playing = true;
		player.paused = false;
		this.manager.emit("trackStart", player, track, payload);
	}

	trackEnd(player, track, payload) {
		// If a track had an error while starting
		if (["LOAD_FAILED", "CLEAN_UP"].includes(payload.reason)) {
			player.queue.previous = player.queue.current;
			player.queue.current = player.queue.shift();
			if (!player.queue.current) {
				return this.queueEnd(player, track, payload);
			}
			this.manager.emit("trackEnd", player, track, payload);
			if (this.manager.options.autoPlay) {
				player.play();
			}
			return;
		}
		// If a track was forcibly played
		if (payload.reason === "REPLACED") {
			this.manager.emit("trackEnd", player, track, payload);
			return;
		}
		// If a track ended and is track repeating
		if (track && player.trackRepeat) {
			if (payload.reason === "STOPPED") {
				player.queue.previous = player.queue.current;
				player.queue.current = player.queue.shift();
			}
			if (!player.queue.current) {
				return this.queueEnd(player, track, payload);
			}
			this.manager.emit("trackEnd", player, track, payload);
			if (this.manager.options.autoPlay) {
				player.play();
			}
			return;
		}
		// If a track ended and is track repeating
		if (track && player.queueRepeat) {
			player.queue.previous = player.queue.current;
			if (payload.reason === "STOPPED") {
				player.queue.current = player.queue.shift();
				if (!player.queue.current) {
					return this.queueEnd(player, track, payload);
				}
			} else {
				player.queue.add(player.queue.current);
				player.queue.current = player.queue.shift();
			}
			this.manager.emit("trackEnd", player, track, payload);
			if (this.manager.options.autoPlay) {
				player.play();
			}
			return;
		}
		// If there is another song in the queue
		if (player.queue.length) {
			player.queue.previous = player.queue.current;
			player.queue.current = player.queue.shift();
			this.manager.emit("trackEnd", player, track, payload);
			if (this.manager.options.autoPlay) {
				player.play();
			}
			return;
		}
		// If there are no songs in the queue
		if (!player.queue.length) {
			return this.queueEnd(player, track, payload);
		}
	}

	queueEnd(player, track, payload) {
		player.queue.current = null;
		player.playing = false;
		this.manager.emit("queueEnd", player, track, payload);
	}

	trackStuck(player, track, payload) {
		player.stop();
		this.manager.emit("trackStuck", player, track, payload);
	}

	trackError(player, track, payload) {
		player.stop();
		this.manager.emit("trackError", player, track, payload);
	}

	socketClosed(player, payload) {
		this.manager.emit("socketClosed", player, payload);
	}
}

class Player {
	options;
	/** The Queue for the Player. */
	queue = new Queue();
	/** Whether the queue repeats the track. */
	trackRepeat = false;
	/** Whether the queue repeats the queue. */
	queueRepeat = false;
	/** The time the player is in the track. */
	position = 0;
	/** Whether the player is playing. */
	playing = false;
	/** Whether the player is paused. */
	paused = false;
	/** The volume for the player */
	volume;
	/** The Node for the Player. */
	node;
	/** The guild for the player. */
	guild;
	/** The voice channel for the player. */
	voiceChannel = null;
	/** The text channel for the player. */
	textChannel = null;
	/** The current state of the player. */
	state = "DISCONNECTED";
	/** The equalizer bands array. */
	bands = new Array(15).fill(0.0);
	/** The voice state object from Discord. */
	voiceState;
	/** The Manager. */
	manager;
	static _manager;
	data = {};

	/**
	 * Set custom data.
	 * @param key
	 * @param value
	 */
	set(key, value) {
		this.data[key] = value;
	}

	/**
	 * Get custom data.
	 * @param key
	 */
	get(key) {
		return this.data[key];
	}

	/** @hidden */
	static init(manager) {
		this._manager = manager;
	}

	/**
	 * Creates a new player, returns one if it already exists.
	 * @param options
	 */
	constructor(options) {
		this.options = options;
		if (!this.manager) this.manager = Player._manager;

		if (!this.manager) {
			throw new RangeError("Manager has not been initiated.");
		}

		this.guild = options.guild;
		this.voiceState = Object.assign({ op: "voiceUpdate", guildId: options.guild });

		if (options.voiceChannel) this.voiceChannel = options.voiceChannel;
		if (options.textChannel) this.textChannel = options.textChannel;

		const node = this.manager.nodes.get(options.node);
		this.node = node || this.manager.leastLoadNodes.first();
		if (!this.node) throw new RangeError("No available nodes.");

		this.manager.players.set(options.guild, this);
		this.manager.emit("playerCreate", this);
		this.setVolume(options.volume ?? 100);
	}

	/**
	 * Same as Manager#search() but a shortcut on the player itself.
	 * @param query
	 * @param requester
	 */
	search(query, requester) {
		return this.manager.search(query, requester);
	}

	/** Connect to the voice channel. */
	connect() {
		if (!this.voiceChannel) {
			throw new RangeError("No voice channel has been set.");
		}
		this.state = "CONNECTING";
		this.manager.options.send(this.guild, {
			op: 4,
			d: {
				guild_id: this.guild,
				channel_id: this.voiceChannel,
				self_mute: this.options.selfMute || false,
				self_deaf: this.options.selfDeafen || false,
			},
		});
		this.state = "CONNECTED";
		return this;
	}

	/** Disconnect from the voice channel. */
	disconnect() {
		if (this.voiceChannel === null) {
			return this;
		}
		this.state = "DISCONNECTING";
		this.pause(true);
		this.manager.options.send(this.guild, {
			op: 4,
			d: {
				guild_id: this.guild,
				channel_id: null,
				self_mute: false,
				self_deaf: false,
			},
		});
		this.voiceChannel = null;
		this.state = "DISCONNECTED";
		return this;
	}

	/** Destroys the player. */
	destroy(disconnect = true) {
		this.state = "DESTROYING";
		if (disconnect) this.disconnect();

		this.node.send({
			op: "destroy",
			guildId: this.guild,
		});
		this.manager.emit("playerDestroy", this);
		this.manager.players.delete(this.guild);
	}

	/**
	 * Sets the player voice channel.
	 * @param channel
	 */
	setVoiceChannel(channel) {
		if (typeof channel !== "string") {
			throw new TypeError("Channel must be a non-empty string.");
		}
		this.voiceChannel = channel;
		this.connect();
		return this;
	}
	/**
	 * Sets the player text channel.
	 * @param channel
	 */
	setTextChannel(channel) {
		if (typeof channel !== "string") {
			throw new TypeError("Channel must be a non-empty string.");
		}
		this.textChannel = channel;
		return this;
	}

	async play(optionsOrTrack, playOptions) {
		if (typeof optionsOrTrack !== "undefined" && TrackUtils.validate(optionsOrTrack)) {
			if (this.queue.current) {
				this.queue.previous = this.queue.current;
			}
			this.queue.current = optionsOrTrack;
		}
		if (!this.queue.current) {
			throw new RangeError("No current track.");
		}
		const finalOptions = playOptions
			? playOptions
			: ["startTime", "endTime", "noReplace"].every((v) => Object.keys(optionsOrTrack || {}).includes(v))
			? optionsOrTrack
			: {};
		if (TrackUtils.isUnresolvedTrack(this.queue.current)) {
			try {
				this.queue.current = await TrackUtils.getClosestTrack(this.queue.current);
			} catch (error) {
				this.manager.emit("trackError", this, this.queue.current, error);
				if (this.queue[0]) {
					return this.play(this.queue[0]);
				}
				return;
			}
		}
		const options = {
			op: "play",
			guildId: this.guild,
			track: this.queue.current.track,
			...finalOptions,
		};
		if (typeof options.track !== "string") {
			options.track = options.track.track;
		}
		await this.node.send(options);
	}

	/**
	 * Sets the player volume.
	 * @param volume
	 */
	setVolume(volume) {
		volume = Number(volume);

		this.volume = Math.max(Math.min(volume, 1000), 0);
		this.node.send({
			op: "volume",
			guildId: this.guild,
			volume: this.volume,
		});

		return this;
	}

	/**
	 * Sets the track repeat.
	 * @param repeat
	 */
	setTrackRepeat(repeat) {
		this.trackRepeat = Boolean(repeat);
		this.queueRepeat = false;

		return this;
	}

	/**
	 * Sets the queue repeat.
	 * @param repeat
	 */
	setQueueRepeat(repeat) {
		this.queueRepeat = Boolean(repeat);
		this.trackRepeat = false;

		return this;
	}

	/** Stops the current track, optionally give an amount to skip to, e.g 5 would play the 5th song. */
	stop(amount) {
		if (typeof amount === "number" && amount > 1) {
			if (amount > this.queue.length) {
				throw new RangeError("Cannot skip more than the queue length.");
			}
			this.queue.splice(0, amount - 1);
		}
		this.node.send({
			op: "stop",
			guildId: this.guild,
		});
		return this;
	}

	/**
	 * Pauses the current track.
	 * @param pause
	 */
	pause(pause) {
		// If already paused or the queue is empty do nothing https://github.com/MenuDocs/erela.js/issues/58
		if (this.paused === pause || !this.queue.totalSize) {
			return this;
		}

		this.playing = !pause;
		this.paused = pause;
		this.node.send({
			op: "pause",
			guildId: this.guild,
			pause,
		});
		return this;
	}

	/**
	 * Seeks to the position in the current track.
	 * @param position
	 */
	seek(position) {
		if (!this.queue.current) {
			return undefined;
		}
		position = Number(position);
		if (isNaN(position)) {
			throw new RangeError("Position must be a number.");
		}
		if (position < 0 || position > this.queue.current.duration) {
			position = Math.max(Math.min(position, this.queue.current.duration), 0);
		}
		this.position = position;
		this.node.send({
			op: "seek",
			guildId: this.guild,
			position,
		});
		return this;
	}
}

/**
 * The player's queue, the `current` property is the currently playing track, think of the rest as the up-coming tracks.
 * @noInheritDoc
 */
class Queue extends Array {
	/** The total duration of the queue. */
	get duration() {
		const current = this.current?.duration ?? 0;
		return this.reduce((acc, cur) => acc + (cur.duration || 0), current);
	}
	/** The total size of tracks in the queue including the current track. */
	get totalSize() {
		return this.length + (this.current ? 1 : 0);
	}
	/** The size of tracks in the queue. */
	get size() {
		return this.length;
	}
	/** The current track */
	current = null;
	/** The previous track */
	previous = null;

	/**
	 * Adds a track to the queue.
	 * @param track
	 * @param [offset=null]
	 */
	add(track, offset) {
		if (!TrackUtils.validate(track)) {
			throw new RangeError("Track must be a `Track` or `Track[]`.");
		}
		if (!this.current) {
			if (!Array.isArray(track)) {
				this.current = track;
				return;
			}

			this.current = (track = [...track]).shift();
		}
		if (typeof offset !== "undefined" && typeof offset === "number") {
			if (isNaN(offset)) {
				throw new RangeError("Offset must be a number.");
			}
			if (offset < 0 || offset > this.length) {
				throw new RangeError(`Offset must be or between 0 and ${this.length}.`);
			}
		}
		if (typeof offset === "undefined" && typeof offset !== "number") {
			if (track instanceof Array) {
				this.push(...track);
			} else {
				this.push(track);
			}
		} else {
			if (track instanceof Array) {
				this.splice(offset, 0, ...track);
			} else {
				this.splice(offset, 0, track);
			}
		}
	}

	remove(startOrPosition = 0, end) {
		if (typeof end !== "undefined") {
			if (isNaN(Number(startOrPosition))) {
				throw new RangeError("Missing `start` parameter.");
			} else if (isNaN(Number(end))) {
				throw new RangeError("Missing `end` parameter.");
			} else if (startOrPosition >= end) {
				throw new RangeError("Start can not be bigger than end.");
			} else if (startOrPosition >= this.length) {
				throw new RangeError(`Start can not be bigger than ${this.length}.`);
			}
			return this.splice(startOrPosition, end - startOrPosition);
		}
		return this.splice(startOrPosition, 1);
	}

	/** Clears the queue. */
	clear() {
		this.splice(0);
	}

	/** Shuffles the queue. */
	shuffle() {
		for (let i = this.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[this[i], this[j]] = [this[j], this[i]];
		}
	}
}

class TrackUtils {
	static trackPartial = null;
	static manager;
	/** @hidden */
	static init(manager) {
		this.manager = manager;
	}
	static setTrackPartial(partial) {
		if (!Array.isArray(partial) || !partial.every((str) => typeof str === "string")) {
			throw new Error("Provided partial is not an array or not a string array.");
		}
		if (!partial.includes("track")) {
			partial.unshift("track");
		}
		this.trackPartial = partial;
	}

	/**
	 * Checks if the provided argument is a valid Track or UnresolvedTrack, if provided an array then every element will be checked.
	 * @param trackOrTracks
	 */
	static validate(trackOrTracks) {
		if (typeof trackOrTracks === "undefined") {
			throw new RangeError("Provided argument must be present.");
		}
		if (Array.isArray(trackOrTracks) && trackOrTracks.length) {
			for (const track of trackOrTracks) {
				if (!(track[TRACK_SYMBOL] || track[UNRESOLVED_TRACK_SYMBOL])) {
					return false;
				}
			}
			return true;
		}
		return (trackOrTracks[TRACK_SYMBOL] || trackOrTracks[UNRESOLVED_TRACK_SYMBOL]) === true;
	}

	/**
	 * Checks if the provided argument is a valid UnresolvedTrack.
	 * @param track
	 */
	static isUnresolvedTrack(track) {
		if (typeof track === "undefined") {
			throw new RangeError("Provided argument must be present.");
		}
		return track[UNRESOLVED_TRACK_SYMBOL] === true;
	}

	/**
	 * Checks if the provided argument is a valid Track.
	 * @param track
	 */
	static isTrack(track) {
		if (typeof track === "undefined") {
			throw new RangeError("Provided argument must be present.");
		}
		return track[TRACK_SYMBOL] === true;
	}

	/**
	 * Builds a Track from the raw data from Lavalink and a optional requester.
	 * @param data
	 * @param requester
	 */
	static build(data, requester) {
		try {
			const track = {
				track: data.track,
				title: data.info.title,
				identifier: data.info.identifier,
				author: data.info.author,
				duration: data.info.length,
				isSeekable: data.info.isSeekable,
				isStream: data.info.isStream,
				uri: data.info.uri,
				thumbnail: data.info.uri.includes("youtube")
					? `https://img.youtube.com/vi/${data.info.identifier}/default.jpg`
					: null,
				displayThumbnail(size = "default") {
					const finalSize = SIZES.find((s) => s === size) ?? "default";
					return this.uri.includes("youtube")
						? `https://img.youtube.com/vi/${data.info.identifier}/${finalSize}.jpg`
						: null;
				},
				requester,
			};
			track.displayThumbnail = track.displayThumbnail.bind(track);
			if (this.trackPartial) {
				for (const key of Object.keys(track)) {
					if (this.trackPartial.includes(key)) {
						continue;
					}
					delete track[key];
				}
			}
			Object.defineProperty(track, TRACK_SYMBOL, {
				configurable: true,
				value: true,
			});
			return track;
		} catch (error) {
			throw new RangeError(`Argument "data" is not a valid track: ${error.message}`);
		}
	}

	/**
	 * Builds a UnresolvedTrack to be resolved before being played  .
	 * @param query
	 * @param requester
	 */
	static buildUnresolved(query, requester) {
		let unresolvedTrack = {
			requester,
			async resolve() {
				const resolved = await TrackUtils.getClosestTrack(this);
				Object.getOwnPropertyNames(this).forEach((prop) => delete this[prop]);
				Object.assign(this, resolved);
			},
		};
		if (typeof query === "string") {
			unresolvedTrack.title = query;
		} else {
			unresolvedTrack = { ...unresolvedTrack, ...query };
		}
		Object.defineProperty(unresolvedTrack, UNRESOLVED_TRACK_SYMBOL, {
			configurable: true,
			value: true,
		});
		return unresolvedTrack;
	}

	static async getClosestTrack(unresolvedTrack) {
		if (!TrackUtils.manager) {
			throw new RangeError("Manager has not been initiated.");
		}
		if (!TrackUtils.isUnresolvedTrack(unresolvedTrack)) {
			throw new RangeError("Provided track is not a UnresolvedTrack.");
		}
		const query = [unresolvedTrack.author, unresolvedTrack.title].filter((str) => !!str).join(" - ");
		const res = await TrackUtils.manager.search(query, unresolvedTrack.requester);
		if (res.loadType !== "SEARCH_RESULT") {
			throw (
				res.exception ?? {
					message: "No tracks found.",
					severity: "COMMON",
				}
			);
		}
		if (unresolvedTrack.author) {
			const channelNames = [unresolvedTrack.author, `${unresolvedTrack.author} - Topic`];
			const originalAudio = res.tracks.find((track) => {
				return (
					channelNames.some((name) => new RegExp(`^${escapeRegExp(name)}$`, "i").test(track.author)) ||
					new RegExp(`^${escapeRegExp(unresolvedTrack.title)}$`, "i").test(track.title)
				);
			});
			if (originalAudio) {
				return originalAudio;
			}
		}
		if (unresolvedTrack.duration) {
			const sameDuration = res.tracks.find(
				(track) => track.duration >= unresolvedTrack.duration - 1500 && track.duration <= unresolvedTrack.duration + 1500,
			);
			if (sameDuration) {
				return sameDuration;
			}
		}
		return res.tracks[0];
	}
}

module.exports.Manager = Manager;
module.exports.Node = Node;
module.exports.Player = Player;
module.exports.Queue = Queue;
