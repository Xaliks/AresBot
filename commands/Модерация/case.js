const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	escapeMarkdown,
	escapeCodeBlock,
	Colors,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const caseNumber = interaction.options.getInteger("номер");
	const punishment = await bot.database.punishment.findFirst({
		where: { caseId: caseNumber },
	});

	if (!punishment) {
		return bot.functions.error(interaction, `Не найдено нарушение с номером \`${caseNumber}\`!`, {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const user = await bot.users.fetch(punishment.userId);
	const moderator = await bot.users.fetch(punishment.moderatorId);

	return interaction.reply({
		embeds: [
			new Embed()
				.setColor(
					[Colors.Orange, Colors.Red, "e66400", null, Colors.Green, Colors.Green][punishment.type],
				)
				.setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
				.setTitle(["Мут", "Бан", "Кик", "Предупреждение", "Размут", "Разбан"][punishment.type])
				.setDescription(
					`Модератор: **${escapeMarkdown(moderator.tag)}**
Время: ${
						punishment.duration ? `\`${bot.functions.time(punishment.duration)}\` / ` : ""
					}<t:${parseInt(punishment.date / 1000)}:R>
\`\`\` ${escapeCodeBlock(punishment.reason || "Причина не указана")} \`\`\``,
				)
				.setFooter({ text: `Нарушение ${punishment.caseId}` })
				.setTimestamp(punishment.date),
		],
	});
};

module.exports.help = {
	name: "case",
	description: "Нарушения пользователя",
	type: ApplicationCommandType.ChatInput,
		options: [
		{
			name: "номер",
			description: "Номер нарушения",
			type: ApplicationCommandOptionType.Integer,
			required: true,
		},
	],

	cooldown: 5000, // 5 сек
	category: "Модерация",
};
