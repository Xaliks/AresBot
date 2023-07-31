const _ = require("lodash");
const Embed = require("../../system/structures/Embed");
const { TrackEndReason, RepeatMode } = require("../../system/structures/MusicManager");

module.exports = (player, track, reason) => {
	if (reason === TrackEndReason.REPLACED) return;
	const { embed } = bot.functions.updatePlayerMessage(player, track);

	if (reason === TrackEndReason.LOAD_FAILED) {
		player.textChannel?.messages
			.edit(player.messageId, {
				embeds: [embed.setFields().setDescription("Произошла какая-то проблема с загрузкой этого трека :(")],
				components: [],
			})
			.catch(() => (player.messageId = null));
	} else {
		player.textChannel?.messages
			.edit(player.messageId, {
				embeds: [embed.setFields().setDescription("Трек прослушан.")],
				components: [],
			})
			.catch(() => (player.messageId = null));
	}

	if (player.queue.size > player.queue.position) {
		if (!bot.channels.cache.get(player.connection.channelId).members.filter((member) => !member.user.bot).size) {
			player.textChannel
				?.send({
					embeds: [
						new Embed().setSuccessTitle().setDescription("В голосовом канале никого не осталось. Останавливаю плеер."),
					],
				})
				.catch(_.noop);

			return player.destroyPlayer();
		}

		if (player.repeat === RepeatMode.track) {
			player.playTrack({
				track: player.queue.currentTrack,
				addToQueue: false,
			});
		} else if (player.repeat === RepeatMode.off) {
			player.playTrack({
				track: player.queue.nextTracks[0],
				queuePosition: player.queue.position + 1,
				addToQueue: false,
			});
		}
	} else {
		if (player.repeat === RepeatMode.queue) {
			player.playTrack({
				track: player.queue.get(1),
				queuePosition: 1,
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
	}
};
