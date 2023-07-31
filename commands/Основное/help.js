const { SlashCommandBuilder, ApplicationCommandOptionType } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const fields = new Map();

	bot.application.commands.cache.each((applicationCommand) => {
		const botCommand =
			bot.commands.get(applicationCommand.name) ||
			bot.commands.get(`${applicationCommand.name}-${applicationCommand.options[0].name}`);

		const commands = fields.get(botCommand.help.category) || [];

		const subCommands =
			applicationCommand.options.filter((option) => option?.type === ApplicationCommandOptionType.Subcommand) || [];

		subCommands.forEach((subCommand) => {
			const localCommand = bot.commands.get(`${applicationCommand.name}-${subCommand.name}`);
			if (!localCommand.help.hideHelp) {
				commands.push(`</${applicationCommand.name} ${subCommand.name}:${applicationCommand.id}>`);
			}
		});

		if (!subCommands.length && !botCommand.help.hideHelp) {
			commands.push(`</${applicationCommand.name}:${applicationCommand.id}>`);
		}

		fields.set(botCommand.help.category, commands);
	});

	return interaction.reply({
		embeds: [
			new Embed()
				.setAuthor({ name: interaction.user.displayName, iconURL: interaction.user.displayAvatarURL() })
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

module.exports.command = new SlashCommandBuilder().setName("help").setDescription("Все команды.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 2_000,
	category: "Основное",
	hideHelp: false,
};
