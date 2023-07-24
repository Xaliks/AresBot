const { escapeMarkdown } = require("discord.js");
const Embed = require("../system/structures/Embed");

module.exports = async (interaction) => {
	const [, interactionId] = interaction.customId.split(":");

	const player = bot.musicManager.players.get(interaction.guild.id);
	const track = player?.queue.currentTrack;
	if (!track) return bot.functions.error(interaction, "Сейчас ничего не играет!");

	if (interactionId === "lyrics") {
		const lyrics = track.lyrics;

		const source = {
			genius: {
				name: "Genius",
				icon: "https://i.xaliks.dev/rTQoD2Jj.png",
			},
		}[lyrics.sourceName];

		return interaction.reply({
			ephemeral: true,
			embeds: [
				new Embed()
					.setAuthor({ name: lyrics.artist.name, iconURL: lyrics.artist.imageUrl, url: lyrics.artist.url })
					.setThumbnail(lyrics.imageUrl)
					.setTitle(escapeMarkdown(lyrics.title))
					.setURL(lyrics.url)
					.setDescription(escapeMarkdown(lyrics.lyrics.slice(0, 4096)))
					.setFooter({ text: source.name, iconURL: source.icon }),
			],
		});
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
