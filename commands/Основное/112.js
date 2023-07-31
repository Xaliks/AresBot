const { SlashCommandBuilder, SlashCommandStringOption, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const reason = interaction.options.get("причина").value;

	await interaction.reply({
		content: "Вы вызвали администрацию в текущий канал!",
		ephemeral: true,
	});

	return interaction.channel.send({
		content: "<@&1002183732041625651>",
		embeds: [
			new Embed()
				.setAuthor({ name: interaction.user.displayName, iconURL: interaction.user.displayAvatarURL() })
				.setDescription(escapeMarkdown(reason)),
		],
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("112")
	.setDescription("Вызвать модераторов в текущий канал.")
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("причина")
			.setDescription("Причина вызова.")
			.setMaxLength(1000),
	);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 60_000,
	category: "Основное",
	hideHelp: false,
};
