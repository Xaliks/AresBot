const { SlashCommandBuilder, SlashCommandIntegerOption, escapeMarkdown, escapeCodeBlock } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const caseNumber = interaction.options.getInteger("номер");
	const punishment = bot.cache.cases.get(caseNumber);

	if (!punishment) {
		return bot.functions.error(interaction, `Не найдено нарушение с номером \`${caseNumber}\`!`, { command: this });
	}

	const { discordUser: user } = await bot.functions.makeCache("users", punishment.userId);
	const { discordUser: moderator } = await bot.functions.makeCache("users", punishment.moderatorId);

	const embed = new Embed({ description: "" })
		.setColor(bot.config.caseColors[punishment.type])
		.setTitle(bot.config.caseTypes[punishment.type])
		.setFooter({ text: `${punishment.id}` })
		.setTimestamp(punishment.date);

	if (user) embed.setAuthor({ name: user.username, iconURL: user.displayAvatarURL() });
	if (moderator) {
		embed.data.description += `Модератор: **${escapeMarkdown(moderator.username)}** / **\`${moderator.id}\`**\n`;
	}
	if (punishment.duration) {
		embed.data.description += `Длительность: **\` ${bot.functions.time(punishment.duration)} \`**\n`;
	}

	embed.data.description += `\`\`\`${escapeCodeBlock(punishment.reason || "Причина не указана")}\`\`\``;

	return interaction.reply({ embeds: [embed] });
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
