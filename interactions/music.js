const { escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Paginator = require("../system/structures/Paginator");
const Embed = require("../system/structures/Embed");

module.exports = async (interaction) => {
	const [, interactionId] = interaction.customId.split(":");

	const player = bot.musicManager.players.get(interaction.guild.id);
	const track = player?.queue.currentTrack;
	if (!track) return bot.functions.error(interaction, "Сейчас ничего не играет!");

	if (interactionId === "lyrics") {
		const lyricsData = track.lyrics;
		const source = {
			genius: {
				name: "Genius",
				icon: "https://i.xaliks.dev/rTQoD2Jj.png",
			},
		}[lyricsData.sourceName];
		const lyrics = _.chunk(lyricsData.lyrics.split("\n"), 25).map((chunk) => chunk.join("\n"));

		const embed = new Embed()
			.setAuthor({ name: lyricsData.artist.name, iconURL: lyricsData.artist.imageUrl, url: lyricsData.artist.url })
			.setThumbnail(lyricsData.imageUrl)
			.setTitle(escapeMarkdown(lyricsData.title))
			.setURL(lyricsData.url)
			.setDescription(escapeMarkdown(lyrics[0]))
			.setFooter({ text: source.name, iconURL: source.icon })
			.setTimestamp(null);

		if (lyrics.length === 1) {
			return interaction.reply({
				ephemeral: true,
				embeds: [embed],
			});
		}

		const paginator = new Paginator({
			sendOptions: { ephemeral: true, embeds: [embed] },

			pageSwitchFunction: async (page) => {
				embed.setDescription(escapeMarkdown(lyrics.at(page - 1)));

				return { embeds: [embed] };
			},
			messageSendFunction: (sendOptions) => interaction.reply(sendOptions),
			messageEditFunction: (editOptions) => interaction.editReply(editOptions),

			disableButtons: true,
			totalPages: lyrics.length,
			restrictToId: interaction.user.id,
		});

		return paginator.start();
	}

	if (interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале с ботом!");
	}

	if (interactionId === "pause") {
		await player.pauseTrack();

		player.emit("update", track);

		return interaction.deferUpdate();
	}
};
