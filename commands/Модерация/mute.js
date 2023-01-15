const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	PermissionFlagsBits,
	SlashCommandStringOption,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	const [duration, reason] = interaction.options.getString("причина").split(":");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (member.communicationDisabledUntilTimestamp > Date.now()) {
		return bot.functions.error(interaction, `${member} уже замучен!`, {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member.user.bot) {
		return bot.functions.error(interaction, "Это бот! Его нельзя замутить!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя замутить себя!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (!member.moderatable) {
		return bot.functions.error(interaction, "Я не могу замутить этого участника!", {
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

	return bot.functions.punish(interaction, 0, member, { reason, duration: Number(duration) });
};

module.exports.command = new SlashCommandBuilder()
	.setName("mute")
	.setDescription("Замутить участника.")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."))
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("причина")
			.setDescription("Причина мута")
			.setChoices(
				...[
					["Общение на иностранном языке", 3600000], // 1 час
					["Засорение чата", 7200000], // 2 часа
					["Капс", 1800000], // полчаса
					["Оффтоп", 1800000], // полчаса
					["Неуважительное отношение к участнику сервера и/или его родных", 10800000], // 3 часа
					["Дезинформация", 3600000], // 1 час
					["Попрошайничество", 3600000], // 1 час
					["Реклама / Продажа", 43200000], // 12 часов
					["Неадекватное поведение", 14400000], // 4 часа
					["Разжигание конфликта", 10800000], // 3 часа
					["Распространение файлов, содержащих материалы противного характера", 43200000], // 12 часов
					["Пинг без причины", 3600000], // 1 час
					["Затрагивание политических тем", 7200000], // 2 часа
				].map(([reason, time]) => {
					return { name: reason, value: `${time}:${reason}` };
				}),
			),
	)
	.setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
