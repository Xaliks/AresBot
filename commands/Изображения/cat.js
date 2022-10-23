const { ApplicationCommandType } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { file: image } = await fetch("https://aws.random.cat/meow").then((data) => data.json());

	return interaction.reply({
		embeds: [new Embed().setTitle("Кошка!").setImage(image)],
	});
};

module.exports.help = {
	name: "cat",
	description: "Случайная картинка кошки",
	type: ApplicationCommandType.ChatInput,

	cooldown: 5000, // 5 сек
	category: "Изображения",
};
