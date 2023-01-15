const { SlashCommandSubcommandBuilder, SlashCommandStringOption } = require("discord.js");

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

	const lock = interaction.options.getString("блокировка") === "true";
	const canSee = interaction.options.getString("видимость") ? interaction.options.getString("видимость") === "true" : null;

	const edit = {
		SendMessages: !lock,
		Connect: !lock,
	};
	if (canSee !== null) edit.ViewChannel = canSee;

	return interaction.member.voice.channel.permissionOverwrites.edit(interaction.guild.id, edit).then(() => {
		bot.functions.success(
			interaction,
			`> Приватка **${lock ? "заблокирована" : "разблокирована"}**!
> Участники **${canSee ? "" : "не"} могут** видеть приватку!`,
			{
				messageOptions: { ephemeral: true },
			},
		);
	});
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("lock")
	.setDescription("Заблокировать/Разблокировать приватку.")
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("блокировка")
			.setDescription("Заблокировать приватку?")
			.setChoices(
				...[
					{ name: "Заблокировать", value: "true" },
					{ name: "Разблокировать", value: "false" },
				],
			),
	)
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(false)
			.setName("видимость")
			.setDescription("Участники смогут видеть приватку?")
			.setChoices(
				...[
					{ name: "Да", value: "true" },
					{ name: "Нет", value: "false" },
				],
			),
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
