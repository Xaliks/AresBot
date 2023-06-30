const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	SlashCommandStringOption,
	PermissionFlagsBits,
	escapeMarkdown,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь");
	const reason = interaction.options.getString("причина");

	if (!user) {
		return bot.functions.error(interaction, "Этого пользователя не существует!", { command: this });
	}

	if (!interaction.guild.bans.cache.has(user.id)) {
		return bot.functions.error(interaction, "Этот пользователь не в бане!", { command: this });
	}

	await interaction.deferReply();

	const punishment = await bot.functions.punish("unban", interaction.user, user, { reason });

	const embed = new Embed()
		.setColor(punishment.color)
		.setTitle(punishment.name)
		.setDescription(`Пользователь **${escapeMarkdown(user.username)}** был разбанен!`)
		.setFooter({ text: `#${punishment.id}` });

	if (reason) embed.data.description += `\n\`\`\`${punishment.reason}\`\`\``;

	return interaction.editReply({ embeds: [embed] });
};

module.exports.command = new SlashCommandBuilder()
	.setName("unban")
	.setDescription("Разбанить пользователя")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("пользователь").setDescription("Пользователь."))
	.addStringOption(new SlashCommandStringOption().setRequired(false).setName("причина").setDescription("Причина разбана."))
	.setDefaultMemberPermissions(PermissionFlagsBits.BanMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: null,
	category: "Модерация",
	hideHelp: true,
};
