const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	SlashCommandStringOption,
	PermissionFlagsBits,
} = require("discord.js");
const { muteReasons } = require("../../config");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	const reason = interaction.options.getString("причина");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", { command: this });
	}

	if (member.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя выдать предупреждение себе!", { command: this });
	}
	if (member.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", { command: this });
	}

	await interaction.deferReply();

	const punishment = await bot.functions.punish("warn", interaction.user, member, { reason });

	const embed = new Embed()
		.setColor(punishment.color)
		.setTitle(punishment.name)
		.setDescription(
			`Участнику ${member} было выдано предупреждение.
\`\`\`${punishment.reason}\`\`\``,
		)
		.setFooter({ text: `#${punishment.id}` });

	return interaction.editReply({ embeds: [embed] });
};

module.exports.command = new SlashCommandBuilder()
	.setName("warn")
	.setDescription("Выдать предупреждение участнику.")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."))
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("причина")
			.setDescription("Причина.")
			.setChoices(
				...muteReasons.map(([reason]) => {
					return { name: reason, value: reason };
				}),
			),
	)
	.setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
