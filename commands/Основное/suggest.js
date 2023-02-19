const {
	SlashCommandBuilder,
	SlashCommandStringOption,
	escapeMarkdown,
	SlashCommandAttachmentOption,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const suggestion = interaction.options.getString("текст");
	const attachment = interaction.options.getAttachment("вложение");

	await interaction.reply({
		content: "Вы отправили идею!",
		ephemeral: true,
	});

	return interaction.guild.channels.cache.get(process.env.GuildSuggestionsChannel).send({
		allowedMentions: { parse: [] },
		content: `Новая идея от участника ${interaction.user} / ${escapeMarkdown(interaction.user.tag)} / \`${
			interaction.user.id
		}\`
> ${escapeMarkdown(suggestion)}`,
		files: attachment ? [attachment] : null,
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("suggest")
	.setDescription("Предложить идею.")
	.addStringOption(
		new SlashCommandStringOption().setRequired(true).setName("текст").setDescription("Текст идеи.").setMaxLength(2_000),
	)
	.addAttachmentOption(
		new SlashCommandAttachmentOption().setRequired(false).setName("вложение").setDescription("Вложение"),
	);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 60 * 60_000,
	category: "Основное",
	hideHelp: false,
};
