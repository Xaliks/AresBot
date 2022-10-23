const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	const reason = interaction.options.getString("причина");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (!member.isCommunicationDisabled()) {
		return bot.functions.error(interaction, `${member} не замучен!`, {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (!member.moderatable) {
		return bot.functions.error(interaction, "Я не могу размутить этого участника!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return bot.functions.punish(interaction, 4, member, { reason });
};

module.exports.help = {
	name: "unmute",
	description: "Размутить участника",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "участник",
			description: "Участник",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "причина",
			description: "Причина размута",
			type: ApplicationCommandOptionType.String,
			required: false,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.ModerateMembers],

	category: "Модерация",
	hideHelp: true,
};
