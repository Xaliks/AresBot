const Embed = require("../../system/structures/Embed");

module.exports = (payload) => {
	if (payload.op === "playerUpdate" && payload.state.position) {
		const player = bot.player.players.get(payload.guildId);
		if (!player) return;

		const voiceChannel = bot.channels.cache.get(player.voiceChannel);
		if (voiceChannel.members.size === 1) {
			const textChannel = bot.channels.cache.get(player.textChannel);

			textChannel.send({
				content: "` ⏹️ ` Все участники вышли из голосового канала! Воспроизведение окончено!",
			});
			player.message.delete().catch(() => null);

			return player.destroy();
		}

		const track = player.queue.current;

		const embed = new Embed()
			.setThumbnail(track.displayThumbnail("maxresdefault"))
			.setAuthor({ name: track.author })
			.setTitle(track.title)
			.setURL(track.uri)
			.setDescription(
				`Длительность: **\` ${humanizeTime(payload.state.position)} \`** / **\` ${
					track.isStream ? "Прямая трансляция" : humanizeTime(track.duration)
				} \`**
Громкость: **${player.volume}%**`,
			)
			.setFooter({ text: `Запросил: ${track.requester.username}` });

		player.message
			.edit({
				content: "` ▶️ ` Сейчас играет:",
				embeds: [embed],
			})
			.catch(() => null);
	}

	if (payload.type === "TrackEndEvent") {
		const player = bot.player.players.get(payload.guildId);

		return player?.message.delete().catch(() => null);
	}
};

function humanizeTime(ms) {
	const temp = [];
	const seconds = Math.floor((ms / 1000) % 60);
	const minutes = Math.floor((ms / 1000 / 60) % 60);
	const hours = Math.floor(ms / 1000 / 60 / 60);

	if (hours > 0) temp.push(hours.toString().length === 1 ? `0${hours}` : hours);
	temp.push(minutes.toString().length === 1 ? `0${minutes}` : minutes);
	temp.push(seconds.toString().length === 1 ? `0${seconds}` : seconds);

	return temp.join(":");
}
