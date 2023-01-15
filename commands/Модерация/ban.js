const {
	SlashCommandBuilder,
	SlashCommandIntegerOption,
	SlashCommandStringOption,
	SlashCommandUserOption,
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
		return bot.functions.error(interaction, "Введите правильное время!\nПример: `1d`, `30мин`, `10 часов`", {
			command: this,
			messageOptions: { ephemeral: true },
		});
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

module.exports.command = new SlashCommandBuilder()
	.setName("ban")
	.setDescription("Забанить пользователя")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("пользователь").setDescription("Пользователь."))
	.addStringOption(new SlashCommandStringOption().setRequired(false).setName("причина").setDescription("Причина бана."))
	.addStringOption(new SlashCommandStringOption().setRequired(false).setName("время").setDescription("Время бана."))
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(false)
			.setName("дни")
			.setDescription("Очистить сообщения до 7 дней, которые были написаны участником.")
			.setChoices(
				...[
					{ name: "7 дней", value: 7 },
					{ name: "6 дней", value: 6 },
					{ name: "5 дней", value: 5 },
					{ name: "4 дня", value: 4 },
					{ name: "3 дня", value: 3 },
					{ name: "2 дня", value: 2 },
					{ name: "1 день", value: 1 },
				],
			),
	)
	.setDefaultMemberPermissions(PermissionFlagsBits.BanMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
