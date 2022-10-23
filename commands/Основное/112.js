const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	escapeMarkdown,
} = require("discord.js");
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
				.setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
				.setDescription(escapeMarkdown(reason)),
		],
	});
};

module.exports.help = {
	name: "112",
	description: "Вызвать модераторов",
	type: ApplicationCommandType.ChatInput,
		options: [
		{
			name: "причина",
			description: "Причина вызова",
			type: ApplicationCommandOptionType.String,
			required: true,
			minLength: 4,
			maxLength: 1000,
		},
	],

	cooldown: 3600000, // 1 час
	category: "Основное",
};
