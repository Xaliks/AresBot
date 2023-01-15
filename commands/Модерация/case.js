const { SlashCommandBuilder, SlashCommandIntegerOption, escapeMarkdown, escapeCodeBlock, Colors } = require("discord.js");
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

	return interaction.reply({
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
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("case")
	.setDescription("Просмотр нарушения по номеру.")
	.addIntegerOption(new SlashCommandIntegerOption().setRequired(true).setName("номер").setDescription("Номер нарушения."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 5_000,
	category: "Модерация",
	hideHelp: false,
};
