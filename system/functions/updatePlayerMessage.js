const { ButtonBuilder, ButtonStyle, escapeMarkdown } = require("discord.js");
const Embed = require("../structures/Embed");

module.exports = (player, track) => {
	track ||= player.queue.currentTrack;
	const nextTracks = player.queue.nextTracks;

	const embed = new Embed()
		.setAuthor({ name: track.info.artists.join(", ") })
		.setTitle(escapeMarkdown(track.info.title))
		.setURL(track.info.uri)
		.setThumbnail(track.info.artworkUrl || null)
		.addFields(
			{
				name: "Длительность",
				value: `\`[${bot.functions.humanizeTime(track.info.position)} / ${
					track.info.isStream ? "Эфир" : bot.functions.humanizeTime(track.info.length)
				}]\``,
				inline: true,
			},
			{
				name: "Громкость",
				value: `${player.volume}%`,
				inline: true,
			},
		)
		.setFooter({ iconURL: track.requestedBy.displayAvatarURL(), text: `Запросил: ${track.requestedBy.username}` })
		.setTimestamp(null);

	if (nextTracks.length) {
		const tracks = nextTracks.slice(0, 3).map(({ info, requestedBy }, index) => {
			return `${index + player.queue.size}. [\`${info.title}\`](<${info.uri}>) [${
				info.isStream ? "Эфир" : bot.functions.humanizeTime(info.length, false)
			}] — ${requestedBy}`;
		});

		if (nextTracks.length > 3) {
			tracks.push(
				`И ещё **${nextTracks.length - 3}** ${bot.functions.plural(
					nextTracks.length - 3,
					["трек", "трека", "треков"],
					false,
				)}`,
			);
		}

		embed.addFields({ name: "Следующие треки", value: tracks.join("\n"), inline: false });
	}

	const components = [
		{
			type: 1,
			components: [
				new ButtonBuilder()
					.setCustomId("music:previous")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.queue.position === 1)
					.setEmoji("<:trackPrevious:1132326581596074106>"),
				new ButtonBuilder()
					.setCustomId("music:pause")
					.setStyle(ButtonStyle.Secondary)
					.setEmoji(player.paused ? "<:trackPlay:1132326577934438572>" : "<:trackPause:1132326574088265871>"),
				new ButtonBuilder()
					.setCustomId("music:next")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.queue.position >= player.queue.size)
					.setEmoji("<:trackNext:1132326571101917294>"),
				new ButtonBuilder()
					.setCustomId("music:stop")
					.setStyle(ButtonStyle.Secondary)
					.setEmoji("<:trackStop:1132343217564692590>"),
			],
		},
		{
			type: 1,
			components: [
				new ButtonBuilder()
					.setCustomId("music:queue")
					.setStyle(ButtonStyle.Secondary)
					.setEmoji("<:trackQueue:1132326584313978930>"),
				new ButtonBuilder()
					.setCustomId("music:volumeDown")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.volume === 0)
					.setEmoji("<:trackVolumeDown:1132326601565151252>"),
				new ButtonBuilder()
					.setCustomId("music:volumeUp")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.volume === 250)
					.setEmoji("<:trackVolumeUp:1132326606367633428>"),
				new ButtonBuilder()
					.setCustomId("music:lyrics")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(!track.lyrics)
					.setEmoji("<:trackLyrics:1132326567146684508>"),
			],
		},
	];

	return { embed, components };
};
