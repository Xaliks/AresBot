const { SlashCommandBuilder, SlashCommandIntegerOption } = require("discord.js");

module.exports.run = async (interaction) => {
	await interaction.deferReply({ ephemeral: true });

	const volume = interaction.options.getInteger("громкость");

	const player = bot.musicManager.players.get(interaction.guild.id);
	if (!player) return bot.functions.error(interaction, "Сейчас ничего не играет!");

	if (interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале с ботом!");
	}

	await player.setVolume(volume);

	return bot.functions.success(
		interaction,
		`<:trackVolumeUp:1132326606367633428> Вы успешно изменили громкость на **${volume}%**`,
	);
};

module.exports.command = new SlashCommandBuilder()
	.setName("volume")
	.setDescription("Изменить громкость музыкального плеера.")
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("громкость")
			.setDescription("Громкость в % (0-250).")
			.setMinValue(0)
			.setMaxValue(250),
	);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Музыка",
	hideHelp: false,
};
