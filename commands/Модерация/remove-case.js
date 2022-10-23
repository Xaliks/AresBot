const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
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

	const deleteRequest = await bot.functions.waitForConfirm(
		(messageOptions) => interaction.reply(messageOptions),
		{
			content: "Вы действительно хотите удалить нарушение?",
			embeds: [
				new Embed()
					.setColor(
						[Colors.Orange, Colors.Red, "e66400", null, Colors.Green, Colors.Green][
							punishment.type
						],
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
		},
		{ collectorTime: 30000, confirmText: "Удалить", cancelText: "Не удалять" },
	);

	if (deleteRequest.type === "confirm") {
		await bot.database.punishment.delete({ where: { caseId: caseNumber } });
		await deleteRequest.interaction.deferUpdate();

		return deleteRequest.interaction.message
			.edit({
				content: `**Нарушение с номером \`${punishment.caseId}\` было удалено!**`,
				components: [],
			})
			.catch(() => null);
	}

	return interaction.deleteReply().catch(() => null);
};

module.exports.help = {
	name: "remove-case",
	description: "Убрать нарушение",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "номер",
			description: "Номер нарушения",
			type: ApplicationCommandOptionType.Integer,
			required: true,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.ManageMessages],

	category: "Модерация",
	hideHelp: true,
};
