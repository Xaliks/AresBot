const { SlashCommandBuilder, SlashCommandUserOption, ButtonBuilder, ButtonStyle } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь") || interaction.user;

	const extensions = ["PNG", "JPG", "WebP", "GIF"];
	const components = [];

	const embed = new Embed()
		.setImage(user.displayAvatarURL({ size: 4096 }))
		.setAuthor({
			name: user.tag,
			iconURL: user.displayAvatarURL(),
		})
		.setDescription(
			extensions
				.filter((extension) => !(!user.avatar.startsWith("a_") && extension === "GIF"))
				.map((extension) => {
					components.push(
						new ButtonBuilder()
							.setStyle(ButtonStyle.Link)
							.setLabel(extension)
							.setURL(user.displayAvatarURL({ forceStatic: true, extension, size: 4096 })),
					);

					return `**[${extension}](${user.displayAvatarURL({
						forceStatic: true,
						extension,
						size: 4096,
					})})**`;
				})
				.join(" | "),
		);

	return interaction.reply({
		embeds: [embed],
		components: [{ type: 1, components }],
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("avatar")
	.setDescription("Аватар пользователя.")
	.addUserOption(new SlashCommandUserOption().setRequired(false).setName("пользователь").setDescription("Пользователь."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Информация",
	hideHelp: false,
};
