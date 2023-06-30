const { SlashCommandBuilder, SlashCommandUserOption, PermissionFlagsBits, escapeMarkdown } = require("discord.js");

module.exports.run = async (interaction) => {
	let member = interaction.options.getMember("участник") || interaction.member;
	if (member.id !== interaction.user.id && !interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
		member = interaction.member;
	}
	const cache = bot.cache.users.get(member.id);

	if (!cache) {
		return bot.functions.error(
			interaction,
			member.id === interaction.user.id
				? `Вы ни разу не подавали заявку на роль! Используйте для этого команду </getrole:${bot.application.commands.cache.findKey(
						(command) => command.name === "getrole",
				  )}>`
				: "Участник ни разу не подавал заявку на роль!",
			{
				command: this,
			},
		);
	}

	await interaction.deferReply();

	const { name } = await bot.functions.updateRole(member, cache.aresNickname);

	return interaction.editReply({
		content: `Обновил роль **${escapeMarkdown(cache.aresNickname)}** на **${name}**!`,
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("updaterole")
	.setDescription("Синхронизировать роль и ник с участником.")
	.addUserOption(new SlashCommandUserOption().setRequired(false).setName("участник").setDescription("Участник."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 10_000,
	category: "Основное",
	hideHelp: false,
};
