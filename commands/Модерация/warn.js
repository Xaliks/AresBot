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

	if (member.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя выдать предупреждение себе!", {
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

	return bot.functions.punish(interaction, 3, member, { reason });
};

module.exports.help = {
	name: "warn",
	description: "Выдать предупреждение участнику",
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
			description: "Причина кика",
			type: ApplicationCommandOptionType.String,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.ManageMessages],

	category: "Модерация",
	hideHelp: true,
};
