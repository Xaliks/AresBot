const { SlashCommandBuilder } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { link: image } = await fetch("https://some-random-api.ml/img/bird").then((data) => data.json());

	return interaction.reply({
		embeds: [new Embed().setTitle("Птица!").setImage(image)],
	});
};

module.exports.command = new SlashCommandBuilder().setName("bird").setDescription("Случайная картинка птицы.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Изображения",
	hideHelp: false,
};
