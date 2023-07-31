const { ButtonBuilder, ButtonStyle, escapeMarkdown } = require("discord.js");
const Embed = require("../structures/Embed");
const { RepeatMode } = require("../structures/MusicManager");

module.exports = (player, track) => {
	track ||= player.queue.currentTrack;
	const nextTracks = player.queue.nextTracks;

	const embed = new Embed()
		.setAuthor({
			iconURL: track.artists[0].image,
			name: track.artists.map((artist) => artist.name).join(", "),
			url: track.artists[0].url,
		})
		.setTitle(escapeMarkdown(track.title))
		.setURL(track.url)
		.setThumbnail(track.image)
		.addFields(
			{
				name: "Длительность",
				value: `\`[${bot.functions.humanizeTime(track.position)} / ${
					track.isStream ? "Эфир" : bot.functions.humanizeTime(track.length)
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
		const tracks = nextTracks.slice(0, 3).map((track, index) => {
			let position = index + player.queue.position + 1;
			if (position > player.queue.size) position -= player.queue.size;

			return `${position}. [\`${track.title.replace(/`/g, "'")}\`](<${track.url}>) [${
				track.isStream ? "Эфир" : bot.functions.humanizeTime(track.length, false)
			}] — ${track.requestedBy}`;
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
					.setStyle(player.paused ? ButtonStyle.Primary : ButtonStyle.Secondary)
					.setEmoji(player.paused ? "<:trackPlay:1132326577934438572>" : "<:trackPause:1132326574088265871>"),
				new ButtonBuilder()
					.setCustomId("music:next")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.queue.position >= player.queue.size && player.repeat !== RepeatMode.queue)
					.setEmoji("<:trackNext:1132326571101917294>"),
				new ButtonBuilder()
					.setCustomId("music:stop")
					.setStyle(ButtonStyle.Secondary)
					.setEmoji("<:trackStop:1132343217564692590>"),
				new ButtonBuilder()
					.setCustomId("music:repeat")
					.setStyle(player.repeat ? ButtonStyle.Primary : ButtonStyle.Secondary)
					.setEmoji(
						[
							"<:trackRepeatOff:1132326594149621873>",
							"<:trackRepeatOne:1132326598847242260>",
							"<:trackRepeat:1132326588374069349>",
						][player.repeat],
					),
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
				new ButtonBuilder()
					.setCustomId("music:shuffle")
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(player.queue.position === player.queue.size)
					.setEmoji("<:shuffle:1135247496231272530>"),
			],
		},
	];

	return { embed, components };
};
