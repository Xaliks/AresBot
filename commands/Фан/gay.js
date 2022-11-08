const { ApplicationCommandType, ApplicationCommandOptionType } = require("discord.js");
const _ = require("underscore");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (member.user.bot) {
		return bot.functions.error(interaction, "Это бот! Он не может быть геем!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return interaction.reply({
		embeds: [
			new Embed()
				.setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
				.setTitle("Гей-машина")
				.setDescription(`${member} на ${_.random(100)}% гей :rainbow_flag:`),
		],
	});
};

module.exports.help = {
	name: "gay",
	description: "Гей машина (Шутка)",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "участник",
			description: "Участник",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	cooldown: 5000, // 5 секунд
	category: "Фан",
};
