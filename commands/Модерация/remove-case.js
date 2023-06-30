const { SlashCommandBuilder, SlashCommandIntegerOption, PermissionFlagsBits, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const caseNumber = interaction.options.getInteger("номер");
	const punishment = bot.cache.cases.get(caseNumber);

	if (!punishment) {
		return bot.functions.error(interaction, `Не найдено нарушение с номером \`${caseNumber}\`!`, { command: this });
	}

	const { discordUser: user } = await bot.functions.makeCache("users", punishment.userId);
	const { discordUser: moderator } = await bot.functions.makeCache("users", punishment.moderatorId);

	const embed = new Embed()
		.setColor(bot.config.caseColors[punishment.type])
		.setTitle(bot.config.caseTypes[punishment.type])
		.setDescription(
			`**Нарушитель**: ${user} / ${escapeMarkdown(user.username)} / \`${user.id}\`
**Модератор**: ${moderator} / ${escapeMarkdown(moderator.username)} / \`${moderator.id}\`

**Дата**: <t:${parseInt(punishment.date.getTime() / 1_000)}:d> <t:${parseInt(punishment.date.getTime() / 1_000)}:T>`,
		)
		.setFooter({ text: `#${punishment.id}` })
		.setTimestamp(punishment.date);

	if (punishment.duration) embed.data.description += `\n**Длительность**: ${bot.functions.time(punishment.duration)}`;
	embed.data.description += `\n\`\`\`${punishment.reason}\`\`\``;

	const deleteRequest = await bot.functions.waitForConfirm(
		(messageOptions) => interaction.reply(messageOptions),
		{
			content: "Вы действительно хотите удалить нарушение?",
			embeds: [embed],
		},
		{ collectorTime: 30000, confirmText: "Удалить", cancelText: "Не удалять" },
	);

	if (deleteRequest.type === "confirm") {
		await bot.database.cases.delete({ where: { id: caseNumber } });
		await deleteRequest.interaction.deferUpdate();
		if (punishment.type === "mute") {
			await interaction.guild.members
				.edit(punishment.userId, {
					communicationDisabledUntil: null,
					reason: `Удаление нарушения \`${punishment.id}\``,
				})
				.catch(_.noop);
		}
		if (punishment.type === "ban") {
			await interaction.guild.bans.remove(punishment.userId, `Удаление нарушения \`${punishment.id}\``).catch(_.noop);
		}

		return deleteRequest.interaction.message
			.edit({
				content: `**Нарушение с номером \`${punishment.id}\` было удалено!**`,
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
