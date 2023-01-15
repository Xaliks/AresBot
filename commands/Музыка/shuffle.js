const { SlashCommandSubcommandBuilder } = require("discord.js");

module.exports.run = async (interaction) => {
	const player = bot.player.get(interaction.guild.id);

	if (!player) {
		return bot.functions.error(interaction, "Сейчас ничего не играет!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (player.voiceChannel !== interaction.member.voice.channelId) {
		return bot.functions.error(
			interaction,
			`Я нахожусь в другом голосовом канале! Зайдите в <#${interaction.guild.members.me.voice.channelId}>!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	player.queue.shuffle();

	return interaction.reply({
		content: "` 🔀 ` Очередь была перемешана!",
	});
};

module.exports.command = new SlashCommandSubcommandBuilder().setName("shuffle").setDescription("Перемешать очередь.");

module.exports.help = {
	topCommandName: "music",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Музыка",
	hideHelp: false,
};
