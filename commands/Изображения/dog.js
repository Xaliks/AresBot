const { SlashCommandBuilder } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { url: image } = await fetch("https://random.dog/woof.json").then((data) => data.json());

	return interaction.reply({
		embeds: [new Embed().setTitle("Собака!").setImage(image)],
	});
};

module.exports.command = new SlashCommandBuilder().setName("dog").setDescription("Случайная картинка собаки.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Изображения",
	hideHelp: false,
};
