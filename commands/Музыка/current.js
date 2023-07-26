const { SlashCommandBuilder } = require("discord.js");
const _ = require("lodash");

module.exports.run = async (interaction) => {
	await interaction.deferReply();

	const player = bot.musicManager.players.get(interaction.guild.id);
	const track = player?.queue.currentTrack;
	if (!track) return bot.functions.error(interaction, "Сейчас ничего не играет!");

	if (interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале с ботом!");
	}

	const { embed, components } = bot.functions.updatePlayerMessage(player, track);

	player.textChannel?.messages.delete(player.messageId).catch(_.noop);
	player.textChannel = interaction.channel;
	return interaction
		.editReply({ embeds: [embed], components, fetchReply: true })
		.then((message) => (player.messageId = message.id));
};

module.exports.command = new SlashCommandBuilder().setName("current").setDescription("Показать текущий трек.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Музыка",
	hideHelp: false,
};
