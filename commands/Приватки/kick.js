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
		return bot.functions.error(interaction, "Я не могу выгнать этого участника! У меня нет прав!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (interaction.member.voice.channelId !== member.voice.channelId) {
		return bot.functions.error(interaction, "Этого участника нет в вашем канале!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	member.voice.disconnect();

	return bot.functions.success(interaction, `${member} был кикнут с приватки!`, {
		messageOptions: { ephemeral: true },
	});
};

module.exports.help = {
	topCommandName: "voice",
	name: "kick",
	description: "Выгнать участника с приватки.",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "участник",
			description: "Участник.",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	cooldown: 10000,
	category: "Приватки",
};
