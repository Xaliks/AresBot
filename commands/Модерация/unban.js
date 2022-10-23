const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь");
	const reason = interaction.options.getString("причина");

	if (!user) {
		return bot.functions.error(interaction, "Этого пользователя не существует!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const guildBans = await bot.guilds.cache.get(process.env.BOT_GUILD).bans.fetch({ cache: true });
	if (!guildBans.has(user.id)) {
		return bot.functions.error(interaction, "Этот пользователь не в бане!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return bot.functions.punish(interaction, 5, user, { reason });
};

module.exports.help = {
	name: "unban",
	description: "Разбанить участника",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "пользователь",
			description: "Пользователь",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "причина",
			description: "Причина разбана",
			type: ApplicationCommandOptionType.String,
			required: false,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.BanMembers],

	category: "Модерация",
	hideHelp: true,
};
