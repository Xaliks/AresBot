const { Plugin, TrackUtils } = require("erela.js");
const { YMApi } = require("ym-api");
const { encodeTrack } = require("lavaplayer-track-info");

const TRACK_REGEX = /^https?:\/\/music\.yandex\.\w+\/album\/(\d+)\/track\/(\d+)\/?$/;
const PLAYLIST_REGEX = /^https?:\/\/music\.yandex\.\w+\/users\/(\S+)\/playlists\/(\d+)\/?$/;

function buildSearch(loadType, tracks, error, name, duration) {
	return {
		loadType,
		tracks: tracks !== null && tracks !== 0 ? tracks : [],
		playlist: name
			? {
					name,
					duration:
						duration || tracks.map((track) => track.duration).reduce((acc, cur) => acc + cur, 0),
			  }
			: null,
		exception: error
			? {
					message: error,
					severity: "COMMON",
			  }
			: null,
	};
}

class YandexMusic extends Plugin {
	constructor() {
		super();
		this.api = new YMApi();

		this.headers = {
			Accept: "application/json",
			"X-Retpath-Y": encodeURI("https://music.yandex.ru/"),
			"Access-Control-Allow-Origin": "*",
			"Access-Control-Allow-Headers": "origin, content-type, accept",
		};
		this.api.init({
			username: process.env.YANDEX_MUSIC_USERNAME,
			password: process.env.YANDEX_MUSIC_PASSWORD,
		});
	}

	load(manager) {
		this.manager = manager;
		this._search = manager.search.bind(manager);
		manager.search = this.search.bind(this);
	}

	async search(query, requester) {
		query = query.query || query;

		// Это трек?
		if (TRACK_REGEX.test(query)) {
			const [, albumId, trackId] = query.match(TRACK_REGEX);

			const trackInfo = await this.api.getSingleTrack(trackId);
			const track = await this.buildTrack(query, trackInfo, requester);

			return buildSearch("TRACK_LOADED", [track]);
		}
		// Это плейлист?
		if (PLAYLIST_REGEX.test(query)) {
			const [, userId, playlistId] = query.match(PLAYLIST_REGEX);

			const playlistInfo = await this.api.getPlaylist(playlistId, userId);
			const tracks = [];

			for (const { track: trackInfo } of playlistInfo.tracks) {
				const track = await this.buildTrack(query, trackInfo, requester);

				tracks.push(track);
			}

			return buildSearch(
				"PLAYLIST_LOADED",
				tracks,
				null,
				playlistInfo.title,
				playlistInfo.durationMs,
			);
		}

		return this._search(query, requester);
	}

	async buildTrack(uri, trackInfo, requester) {
		const [downloadInfo] = await this.api.getTrackDownloadInfo(trackInfo.id);
		const downloadLink = await this.api.getTrackDirectLink(downloadInfo.downloadInfoUrl);

		const track = encodeTrack({
			flags: 1,
			version: 1,
			title: trackInfo.title,
			author: trackInfo.artists.map((artist) => artist.name).join(", "),
			// eslint-disable-next-line no-undef
			length: BigInt(trackInfo.durationMs),
			identifier: downloadLink,
			isStream: false,
			uri,
			source: "http",
			probeInfo: {
				raw: "mp3",
				name: "mp3",
				parameters: null,
			},
			position: 0n,
		}).toString("base64");

		const buildedTrack = TrackUtils.build(
			{
				track,
				info: {
					title: trackInfo.title,
					identifier: trackInfo.id,
					author: trackInfo.artists.map((artist) => artist.name).join(", "),
					length: trackInfo.durationMs,
					isSeekable: true,
					isStream: false,
					uri,
				},
			},
			requester,
		);

		buildedTrack.thumbnail = `https://${trackInfo.coverUri.slice(0, -2)}400x400`;
		buildedTrack.displayThumbnail = () => {
			return buildedTrack.thumbnail;
		};

		return buildedTrack;
	}
}

module.exports.YandexMusic = YandexMusic;
