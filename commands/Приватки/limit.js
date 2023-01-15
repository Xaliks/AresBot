const { SlashCommandSubcommandBuilder, SlashCommandIntegerOption } = require("discord.js");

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

	const userLimit = interaction.options.getInteger("лимит");

	if (userLimit > 99 || userLimit < 0) {
		return bot.functions.error(
			interaction,
			"Вы ввели неправильный лимит! Он должен быть не больше **99** и не меньше **0**!",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}
	if (userLimit === interaction.member.voice.channel.userLimit) {
		return bot.functions.error(interaction, "Такое лимит участников уже стоит!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return interaction.member.voice.channel.edit({ userLimit }).then((channel) =>
		bot.functions.success(
			interaction,
			`Вы установили новый лимит участников в приватке \`${channel.name}\` - \`${userLimit}\`!`,
			{
				messageOptions: { ephemeral: true },
			},
		),
	);
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("limit")
	.setDescription("Изменить/Убрать лимит участников в приватке.")
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("лимит")
			.setDescription("Новый лимит участников в приватке")
			.setMinValue(0)
			.setMaxValue(99),
	);

module.exports.help = {
	topCommandName: "voice",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 5_000,
	category: "Приватки",
	hideHelp: false,
};
