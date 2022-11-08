const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	ButtonBuilder,
	ButtonStyle,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	if (interaction.member._roles.includes("1002671325669761105")) {
		return bot.functions.error(
			interaction,
			"Ваша заявка на получение роли **уже** на проверке. Пожалуйста, проявите терпение и дождитесь её окончания.",
			{ command: this, messageOptions: { ephemeral: true } },
		);
	}

	const nickname = interaction.options.getString("никнейм").match(/^[A-z0-9._-]{3,20}$/)?.[0];
	const role = interaction.guild.roles.cache.get(interaction.options.getString("донат"));
	const screenshot = interaction.options.getAttachment("скриншот");

	if (!nickname) {
		return bot.functions.error(
			interaction,
			"Вы используете недопустимый ник! Используйте **только** латинские символы!",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}
	if (!screenshot.height || !screenshot.width) {
		return bot.functions.error(
			interaction,
			"Вы указали не **скриншот**, или такой формат картинки не поддерживается!",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	if (!interaction.member.roles.cache.has("1002671325669761105")) {
		interaction.member._roles.push("1002671325669761105");
	}
	await interaction.member.edit({
		nick: null,
		roles: interaction.member._roles.filter(
			(roleId) => !this.help.options[1].choices.map((role) => role.value).includes(roleId),
		),
	});
	await interaction.guild.channels.cache.get("1002658016681807952").send({
		content: `<@741715469022658591>\nПринимаем заявку от ${interaction.user}?`,
		embeds: [
			new Embed()
				.setColor(role.color)
				.setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
				.setDescription(
					`${role}
> Ник: **${nickname}**`,
				)
				.setImage(screenshot.url),
		],
		components: [
			{
				type: 1,
				components: [
					new ButtonBuilder()
						.setCustomId(
							`getRole:acceptRequest:${interaction.user.id}:${nickname}:${role.id}:${Date.now()}`,
						)
						.setStyle(ButtonStyle.Success)
						.setLabel("Принять"),
					new ButtonBuilder()
						.setCustomId(
							`getRole:declineRequest:${interaction.user.id}:${nickname}:${role.id}:${Date.now()}`,
						)
						.setStyle(ButtonStyle.Danger)
						.setLabel("Отклонить"),
				],
			},
		],
	});

	return interaction.reply({
		content:
			"`✅` Вы подали заявку на получение роли! Пожалуйста, проявите терпение и подождите окончания проверки.",
		ephemeral: true,
	});
};

module.exports.help = {
	name: "getrole",
	description: "Получить роль с вашим донатом на сервере",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "никнейм",
			description: "Ваш никнейм",
			type: ApplicationCommandOptionType.String,
			required: true,
			minLength: 3,
			maxLength: 20,
		},
		{
			type: ApplicationCommandOptionType.String,
			name: "донат",
			description: "Выберите ваш донат",
			choices: [
				{ name: "Игрок", value: "851777060841586728" },
				{ name: "Гидра", value: "702264783050899537" },
				{ name: "Цербер", value: "702264778768515183" },
				{ name: "Тритон", value: "702264644214980659" },
				{ name: "Феникс", value: "702264639936921650" },
				{ name: "Пандар", value: "702264631124557854" },
				{ name: "Жара", value: "855774930233458708" },
				{ name: "Холод", value: "925704606154104862" },
				{ name: "Кронос", value: "702264627219792003" },
				{ name: "Лето", value: "855772011254513706" },
				{ name: "Зима", value: "925791761689882635" },
				{ name: "Бустер", value: "749320881720918077" },
				{ name: "Фобос", value: "702264616859861072" },
				{ name: "Арес", value: "702264348663480521" },
				{ name: "Аристократ", value: "923196477969428530" },
			],
			required: true,
		},
		{
			type: ApplicationCommandOptionType.Attachment,
			name: "скриншот",
			description: "Прикрепите скриншот меню справа (где виден никнейм и донат)",
			required: true,
		},
	],

	cooldown: 3600000, // 1 час
	category: "Основное",
};
