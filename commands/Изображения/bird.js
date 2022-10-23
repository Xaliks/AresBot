const { ApplicationCommandType } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const { fetch } = require("undici");

module.exports.run = async (interaction) => {
	const { link: image } = await fetch("https://some-random-api.ml/img/bird").then((data) =>
		data.json(),
	);

	return interaction.reply({
		embeds: [new Embed().setTitle("Птица!").setImage(image)],
	});
};

module.exports.help = {
	name: "bird",
	description: "Случайная картинка птицы",
	type: ApplicationCommandType.ChatInput,

	cooldown: 5000, // 5 сек
	category: "Изображения",
};
