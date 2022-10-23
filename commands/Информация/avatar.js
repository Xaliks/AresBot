const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	ButtonBuilder,
	ButtonStyle,
} = require("discord.js");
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

module.exports.help = {
	name: "avatar",
	description: "Аватар пользователя",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "пользователь",
			description: "Пользователь",
			type: ApplicationCommandOptionType.User,
			required: false,
		},
	],

	cooldown: 5000, // 5 сек
	category: "Информация",
};
