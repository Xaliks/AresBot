const { SlashCommandBuilder, SlashCommandUserOption } = require("discord.js");
const _ = require("lodash");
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

module.exports.command = new SlashCommandBuilder()
	.setName("gay")
	.setDescription("Гей машина (Шутка).")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Фан",
	hideHelp: false,
};
