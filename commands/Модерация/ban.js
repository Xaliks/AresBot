const {
	SlashCommandBuilder,
	SlashCommandIntegerOption,
	SlashCommandStringOption,
	SlashCommandUserOption,
	PermissionFlagsBits,
	escapeMarkdown,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const { user, member } = interaction.options.get("пользователь");
	const [reason, duration] = interaction.options.getString("причина").split(":");
	const deleteDays = interaction.options.getInteger("дни");

	if (!user) {
		return bot.functions.error(interaction, "Этого пользователя не существует!", { command: this });
	}

	if (interaction.guild.bans.cache.has(user.id)) {
		return bot.functions.error(interaction, `**${escapeMarkdown(user.username)}** уже в бане!`, { command: this });
	}
	if (user.bot) {
		return bot.functions.error(interaction, "Это бот! Его нельзя забанить!", { command: this });
	}
	if (user.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя забанить себя!", { command: this });
	}
	if (member && !member.moderatable) {
		return bot.functions.error(interaction, "Я не могу забанить этого участника!", { command: this });
	}
	if (member?.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", { command: this });
	}

	await interaction.deferReply();

	const punishment = await bot.functions.punish("ban", interaction.user, user, {
		reason,
		duration: parseInt(duration) || undefined,
		incrementTime: false,
		extra: { deleteDays },
	});
	const endTimestamp = parseInt((Date.now() + punishment.duration) / 1000);
	const startTimestamp = parseInt(Date.now() / 1000);

	const embed = new Embed()
		.setColor(punishment.color)
		.setTitle(punishment.name)
		.setDescription(
			`Участнику ${user} был выдан бан ${
				punishment.duration ? `до <t:${endTimestamp}:f> (<t:${endTimestamp}:R>)` : `от <t:${startTimestamp}:f>`
			}
\`\`\`${punishment.reason}\`\`\``,
		)
		.setFooter({ text: `#${punishment.id}` });

	return interaction.editReply({ embeds: [embed] });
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
