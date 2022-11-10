const { ApplicationCommandOptionType } = require("discord.js");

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
		where: { channelId: interaction.member.voice.channelId },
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
	let ban = interaction.options.getString("запретить");
	ban = ban === "false" ? false : ban === "true" ? true : null;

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
	if (!member.manageable) {
		return bot.functions.error(
			interaction,
			"Я не могу забанить этого участника! У меня нет прав!",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	if (ban && interaction.member.voice.channelId === member.voice.channelId) {
		member.voice.disconnect();
	}

	return interaction.member.voice.channel.permissionOverwrites
		.edit(member.id, {
			Connect: !ban,
			SendMessages: !ban,
		})
		.then(() => {
			bot.functions.success(interaction, `Права ${member} изменены!`, {
				messageOptions: { ephemeral: true },
			});
		});
};

module.exports.help = {
	topCommandName: "voice",
	name: "ban",
	description: "Запретить участнику заходить в приватку.",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "участник",
			description: "Участник.",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "запретить",
			description: "Запретить участнику заходить в приватку?",
			type: ApplicationCommandOptionType.String,
			choices: [
				{ name: "Да", value: "true" },
				{ name: "По умолчанию", value: "null" },
				{ name: "Нет", value: "false" },
			],
			required: true,
		},
	],

	cooldown: 15000,
	category: "Приватки",
};
