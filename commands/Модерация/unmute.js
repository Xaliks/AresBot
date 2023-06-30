const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	SlashCommandStringOption,
	PermissionFlagsBits,
	escapeMarkdown,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	const reason = interaction.options.getString("причина");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", { command: this });
	}

	if (!member.isCommunicationDisabled()) {
		return bot.functions.error(interaction, `${member} не замучен!`, { command: this });
	}
	if (!member.moderatable) {
		return bot.functions.error(interaction, "Я не могу размутить этого участника!", { command: this });
	}
	if (member.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", { command: this });
	}

	await interaction.deferReply();

	const punishment = await bot.functions.punish("unmute", interaction.user, member, { reason });

	const embed = new Embed()
		.setColor(punishment.color)
		.setTitle(punishment.name)
		.setDescription(`Участник **${escapeMarkdown(member.user.username)}** был размучен!`)
		.setFooter({ text: `#${punishment.id}` });

	if (reason) embed.data.description += `\n\`\`\`${punishment.reason}\`\`\``;

	return interaction.editReply({ embeds: [embed] });
};

module.exports.command = new SlashCommandBuilder()
	.setName("unmute")
	.setDescription("Размутить участника")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."))
	.addStringOption(new SlashCommandStringOption().setRequired(false).setName("причина").setDescription("Причина размута."))
	.setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
