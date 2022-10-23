const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
	escapeMarkdown,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const { user, member } = interaction.options.get("пользователь");
	const duration = bot.functions.getTime(interaction.options.getString("время"));
	const deleteDays = interaction.options.getInteger("дни");
	const reason = interaction.options.getString("причина");

	if (!user) {
		return bot.functions.error(interaction, "Этого пользователя не существует!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (duration === null) {
		return bot.functions.error(
			interaction,
			"Введите правильное время!\nПример: `1d`, `30мин`, `10 часов`",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	const guildBans = await bot.guilds.cache.get(process.env.BOT_GUILD).bans.fetch({ cache: true });
	if (guildBans.has(user.id)) {
		return bot.functions.error(interaction, `**${escapeMarkdown(user.tag)}** уже в бане!`, {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (user.bot) {
		return bot.functions.error(interaction, "Это бот! Его нельзя забанить!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (user.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя забанить себя!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member && !member.moderatable) {
		return bot.functions.error(interaction, "Я не могу забанить этого участника!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member?.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return bot.functions.punish(interaction, 1, user, { reason, duration, deleteDays });
};

module.exports.help = {
	name: "ban",
	description: "забанить пользователя",
	type: ApplicationCommandType.ChatInput,
		options: [
		{
			name: "пользователь",
			description: "Пользователь",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
		{
			name: "время",
			description: "Время бана",
			type: ApplicationCommandOptionType.String,
		},
		{
			name: "дни",
			description: "Очистить сообщения до 7 дней, которые были написаны участником",
			type: ApplicationCommandOptionType.Integer,
			choices: [
				{ name: "7 дней", value: 7 },
				{ name: "6 дней", value: 6 },
				{ name: "5 дней", value: 5 },
				{ name: "4 дня", value: 4 },
				{ name: "3 дня", value: 3 },
				{ name: "2 дня", value: 2 },
				{ name: "1 день", value: 1 },
			],
		},
		{
			name: "причина",
			description: "Причина бана",
			type: ApplicationCommandOptionType.String,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.BanMembers],

	category: "Модерация",
	hideHelp: true,
};
