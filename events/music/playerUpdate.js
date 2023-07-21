const Embed = require("../../system/structures/Embed");

module.exports = async (player, track) => {
	if (!player.playerMessage) return;

	const nextTracks = player.queue.nextTracks;

	const embed = new Embed()
		.setAuthor({ name: track.info.author })
		.setTitle(track.info.title)
		.setURL(track.info.uri)
		.setThumbnail(track.info.artworkUrl || null)
		.addFields(
			{
				name: "Длительность",
				value: `\`[${bot.functions.humanizeTime(track.info.position)} / ${
					track.info.isStream ? "Эфир" : bot.functions.humanizeTime(track.info.length)
				} ]\``,
				inline: true,
			},
			{
				name: "Громкость",
				value: `${player.volume}%`,
				inline: true,
			},
		)
		.setFooter({ iconURL: track.requestedBy.displayAvatarURL(), text: `Запросил: ${track.requestedBy.username}` });

	if (nextTracks.size) {
		embed.addFields({
			name: "Следующие треки",
			value: `${nextTracks(3)
				.map(({ info, requestedBy }, index) => {
					return `${index + 1}. [\`${info.title}\`](<${info.uri}>) [${
						info.isStream ? "Эфир" : bot.functions.humanizeTime(info.length, false)
					}] - ${requestedBy}`;
				})
				.join("\n")}
	${
		nextTracks.size > 3
			? `И еще **${nextTracks.size - 3}** ${bot.functions.plural(nextTracks.size - 3, ["трек", "трека", "треков"], false)}`
			: ""
	}`,
			inline: false,
		});
	}

	player.playerMessage = await player.playerMessage.edit({ embeds: [embed] }).catch(() => null);
};
