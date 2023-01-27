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

	const newName = interaction.options.getString("имя").trim();

	if (newName === interaction.member.voice.channel.name) {
		return bot.functions.error(interaction, "Такое название уже стоит!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return interaction.member.voice.channel
		.edit({ name: newName })
		.then((channel) =>
			bot.functions.success(interaction, `Вы переименовали приватку на \`${channel.name}\`!`, {
				messageOptions: { ephemeral: true },
			}),
		)
		.catch((error) => {
			if (error.code === 50035) {
				return bot.functions.error(
					interaction,
					`**\` ${newName} \`** Не может быть установлено как новое название канала!`,
					{
						messageOptions: { ephemeral: true },
					},
				);
			}

			console.error(error);
		});
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("name")
	.setDescription("Изменить имя приватки.")
	.addStringOption(
		new SlashCommandStringOption().setRequired(true).setName("имя").setDescription("Новое имя приватки").setMaxLength(25),
	);

module.exports.help = {
	topCommandName: "voice",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 300000,
	category: "Приватки",
	hideHelp: false,
};
