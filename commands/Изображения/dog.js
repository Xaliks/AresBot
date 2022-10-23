const { ApplicationCommandType } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { url: image } = await fetch("https://random.dog/woof.json").then((data) => data.json());

	return interaction.reply({
		embeds: [new Embed().setTitle("Собака!").setImage(image)],
	});
};

module.exports.help = {
	name: "dog",
	description: "Случайная картинка собаки",
	type: ApplicationCommandType.ChatInput,

	cooldown: 5000, // 5 сек
	category: "Изображения",
};
