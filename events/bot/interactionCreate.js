const { existsSync } = require("node:fs");
const Logger = require("../../system/structures/Logger");

module.exports = async (interaction) => {
	if (interaction.guild?.id !== bot.config.GuildId) return;

	if (interaction.isChatInputCommand()) {
		let commandName;

		if (bot.commands.has(interaction.commandName)) commandName = interaction.commandName;
		else commandName = `${interaction.commandName}-${interaction.options.getSubcommand(false)}`;

		const command = bot.commands.get(commandName);

		// ------ Кулдаун ------
		const cooldown = command.help.cooldown;
		if (cooldown) {
			const timestamp = bot.timestamps.get(`${commandName}_${interaction.user.id}`) || 0;
			if (Date.now() - timestamp < cooldown) {
				return bot.functions.error(
					interaction,
					`Данная команда имеет задержку!
Используйте её повторно **<t:${parseInt((Date.now() + (cooldown - (Date.now() - timestamp))) / 1000)}:R>**`,
				);
			}

			bot.timestamps.set(`${commandName}_${interaction.user.id}`, Date.now());
		}

		try {
			await command.run(interaction);
		} catch (error) {
			Logger.error(commandName, error);
			bot.functions.error(interaction, "Произошла какая-то внутренняя ошибка! Пожалуйста, свяжитесь с создателем бота.");
		}
	} else {
		if (existsSync(`./interactions/${interaction.customId.split(":").at(0)}.js`)) {
			try {
				await require(`../../interactions/${interaction.customId.split(":").at(0)}`)(interaction);
			} catch (error) {
				Logger.error(interaction.customId, error);
				bot.functions.error(
					interaction,
					"Произошла какая-то внутренняя ошибка! Пожалуйста, свяжитесь с создателем бота.",
					{ messageOptions: { ephemeral: true } },
				);
			}
		}
	}
};
