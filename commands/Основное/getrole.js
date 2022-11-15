const { ApplicationCommandType, ApplicationCommandOptionType, ButtonBuilder, ButtonStyle } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const aresRoles = require("../../data/aresRoles");

module.exports.run = async (interaction) => {
	const cache = await bot.database.member.findFirst({ where: { memberId: interaction.member.id } });

	if (cache?.memberId) {
		return bot.functions.error(
			interaction,
			"Вы уже имеете роль донатера! Пожалуйста, обратитесь к администрации, если это не так.",
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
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

	await interaction.member.edit({
		nick: null,
		roles: interaction.member._roles.filter((roleId) => !aresRoles.ids[roleId]),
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
						.setCustomId(`getRole:acceptRequest:${interaction.user.id}:${nickname}:${role.id}:${Date.now()}`)
						.setStyle(ButtonStyle.Success)
						.setLabel("Принять"),
					new ButtonBuilder()
						.setCustomId(`getRole:declineRequest:${interaction.user.id}:${nickname}:${role.id}:${Date.now()}`)
						.setStyle(ButtonStyle.Danger)
						.setLabel("Отклонить"),
				],
			},
		],
	});

	return interaction.reply({
		content: "`✅` Вы подали заявку на получение роли! Пожалуйста, проявите терпение и подождите окончания проверки.",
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
			choices: Object.entries(aresRoles.ids).map(([id, name]) => {
				return { name, value: id };
			}),
			required: true,
		},
		{
			type: ApplicationCommandOptionType.Attachment,
			name: "скриншот",
			description: "Прикрепите скриншот меню справа (где виден никнейм и донат)",
			required: true,
		},
	],

	cooldown: 10800000, // 3 часа
	category: "Основное",
};
