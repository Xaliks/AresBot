const _ = require("lodash");
const Embed = require("../../system/structures/Embed");
const { TrackEndReason } = require("../../system/structures/MusicManager");

module.exports = (player, track, reason) => {
	if (reason === TrackEndReason.REPLACED) return;
	if (reason === TrackEndReason.LOAD_FAILED) {
		player.playerMessage
			?.edit({
				embeds: [
					new Embed()
						.setAuthor({ name: track.info.artists.join(", ") })
						.setTitle(track.info.title)
						.setURL(track.info.uri)
						.setThumbnail(track.info.artworkUrl || null)
						.setDescription("Произошла какая-то проблема с загрузкой этого трека :(")
						.setFooter({ iconURL: track.requestedBy.displayAvatarURL(), text: `Запросил: ${track.requestedBy.username}` }),
				],
				components: [],
			})
			.catch(_.noop);
	} else {
		player.playerMessage
			?.edit({
				embeds: [
					new Embed()
						.setAuthor({ name: track.info.artists.join(", ") })
						.setTitle(track.info.title)
						.setURL(track.info.uri)
						.setThumbnail(track.info.artworkUrl || null)
						.setDescription("Трек прослушан.")
						.setFooter({ iconURL: track.requestedBy.displayAvatarURL(), text: `Запросил: ${track.requestedBy.username}` }),
				],
				components: [],
			})
			.catch(_.noop);
	}

	if (player.queue.size > player.queue.position) {
		player.playTrack({
			track: player.queue.nextTracks[0],
			queuePosition: player.queue.position + 1,
			addToQueue: false,
		});
	} else {
		player.textChannel
			?.send({
				embeds: [new Embed().setSuccessTitle().setDescription("Очередь воспроизведения окончена. Выхожу из канала.")],
			})
			.catch(_.noop);

		player.destroyPlayer();
	}
};
