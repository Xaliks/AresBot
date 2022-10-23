const { ApplicationCommandType } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const fields = new Map();

	bot.application.commands.cache.each((applicationCommand) => {
		const botCommand =
			bot.commands.get(applicationCommand.name) ||
			bot.commands.get(`${applicationCommand.name}-${applicationCommand.options[0].name}`);

		if (botCommand.help.hideHelp) return;

		const commands = fields.get(botCommand.help.category) || [];

		commands.push(
			`</${applicationCommand.name}${
				applicationCommand.options?.[0]?.type === 1 ? ` ${applicationCommand.options[0].name}` : ""
			}:${applicationCommand.id}>`,
		);
		fields.set(botCommand.help.category, commands);
	});

	return interaction.reply({
		embeds: [
			new Embed()
				.setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
				.addFields(
					[...fields.entries()].map(([name, commands]) => {
						return {
							name,
							value: commands.join(" "),
						};
					}),
				),
		],
	});
};

module.exports.help = {
	name: "help",
	description: "Все команды",
	type: ApplicationCommandType.ChatInput,
	
	cooldown: 5000, // 5 сек
	category: "Основное",
};
