const Embed = require("../../system/structures/Embed");

module.exports = async (player, track) => {
	const channel = bot.channels.cache.get(player.textChannel);

	player.message = await channel.send({
		content: "` ▶️ ` Сейчас играет:",
		embeds: [
			new Embed()
				.setThumbnail(track.displayThumbnail())
				.setAuthor({ name: track.author })
				.setTitle(track.title)
				.setURL(track.uri)
				.setThumbnail(track.displayThumbnail())
				.setDescription(
					`Длительность: **\` 00:00 \`** / **\` ${
						track.isStream ? "Прямая трансляция" : humanizeTime(track.duration)
					} \`**
Громкость: **${player.volume}%**`,
				)
				.setFooter({ text: `Запросил: ${track.requester.username}` }),
		],
	});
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
