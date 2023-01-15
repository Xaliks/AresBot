const {
	SlashCommandBuilder,
	SlashCommandIntegerOption,
	PermissionFlagsBits,
	escapeMarkdown,
	escapeCodeBlock,
	Colors,
} = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const caseId = interaction.options.getInteger("номер");
	const punishment = await bot.database.punishment.findFirst({ where: { caseId } });

	if (!punishment) {
		return bot.functions.error(interaction, `Не найдено нарушение с номером \`${caseId}\`!`, {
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
					.setColor([Colors.Orange, Colors.Red, "e66400", null, Colors.Green, Colors.Green][punishment.type])
					.setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
					.setTitle(["Мут", "Бан", "Кик", "Предупреждение", "Размут", "Разбан"][punishment.type])
					.setDescription(
						`Модератор: **${escapeMarkdown(moderator.tag)}**
Время: ${punishment.duration ? `\`${bot.functions.time(punishment.duration)}\` / ` : ""}<t:${parseInt(
							punishment.date / 1000,
						)}:R>
\`\`\` ${escapeCodeBlock(punishment.reason || "Причина не указана")} \`\`\``,
					)
					.setFooter({ text: `Нарушение ${punishment.caseId}` })
					.setTimestamp(punishment.date),
			],
		},
		{ collectorTime: 30000, confirmText: "Удалить", cancelText: "Не удалять" },
	);

	if (deleteRequest.type === "confirm") {
		await bot.database.punishment.delete({ where: { caseId } });
		await deleteRequest.interaction.deferUpdate();

		return deleteRequest.interaction.message
			.edit({
				content: `**Нарушение с номером \`${punishment.caseId}\` было удалено!**`,
				components: [],
			})
			.catch(_.noop);
	}

	return interaction.deleteReply().catch(_.noop);
};

module.exports.command = new SlashCommandBuilder()
	.setName("remove-case")
	.setDescription("Удалить нарушение по его номеру.")
	.addIntegerOption(new SlashCommandIntegerOption().setRequired(true).setName("номер").setDescription("Номер нарушения."))
	.setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
