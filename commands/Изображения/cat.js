const { SlashCommandBuilder } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { file: image } = await fetch("https://aws.random.cat/meow").then((data) => data.json());

	return interaction.reply({
		embeds: [new Embed().setTitle("Кошка!").setImage(image)],
	});
};

module.exports.command = new SlashCommandBuilder().setName("cat").setDescription("Случайная картинка кошки.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Изображения",
	hideHelp: false,
};
