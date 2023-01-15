const { SlashCommandSubcommandBuilder, SlashCommandUserOption } = require("discord.js");

module.exports.run = async (interaction) => {
	if (
		interaction.member.voice.channel?.parentId !== process.env.BOT_GUILD_VOICEROOM_CATEGORY ||
		interaction.member.voice.channelId === process.env.BOT_GUILD_VOICEROOM_CHANNEL
	) {
		return bot.functions.error(interaction, "Вы должны находиться в приватке!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const VoiceChannel = await bot.database.voiceChannel.findFirst({
		where: { id: interaction.member.voice.channelId },
	});
	if (!VoiceChannel) {
		return bot.functions.error(interaction, "Вы должны находиться в приватке!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (VoiceChannel.ownerId !== interaction.user.id) {
		return bot.functions.error(interaction, "Вы не владелец приватки!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const member = interaction.options.getMember("участник");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member.id === interaction.user.id) {
		return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (interaction.member.voice.channelId !== member.voice.channelId) {
		return bot.functions.error(interaction, "Этого участника нет в вашей приватке!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return member.voice.disconnect().then(() => {
		bot.functions.success(interaction, `Права ${member} изменены!`, {
			messageOptions: { ephemeral: true },
		});
	});
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("kick")
	.setDescription("Выгнать участника из приватки.")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."));

module.exports.help = {
	topCommandName: "voice",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Приватки",
	hideHelp: false,
};
