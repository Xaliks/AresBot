const { existsSync } = require("node:fs");
const { CommandInteraction } = require("discord.js");
const Logger = require("../../system/structures/Logger");
const permissions = require("../../data/permissions");

module.exports = async (interaction) => {
	if (interaction.member && !interaction.member.cache) {
		interaction.member.cache = await bot.database.member.findFirst({
			where: { memberId: interaction.user.id },
		});
	}

	if (interaction instanceof CommandInteraction) {
		let name;

		try {
			name = `${interaction.commandName}-${interaction.options.getSubcommand()}`;
		} catch (e) {
			name = interaction.commandName;
		}

		const command = bot.commands.get(name);

		// ------ Кулдаун ------
		const timestamp = bot.timestamps.get(`${name}_${interaction.user.id}`) || 0;
		const cooldown = command.help.cooldown || 2000;
		if (Date.now() - timestamp < cooldown) {
			return bot.functions.error(
				interaction,
				`Данная команда имеет задержку!
Используйте её повторно **<t:${parseInt(
					(Date.now() + (cooldown - (Date.now() - timestamp))) / 1000,
				)}:R>**`,
				{ messageOptions: { ephemeral: true } },
			);
		}

		bot.timestamps.set(`${name}_${interaction.user.id}`, Date.now());

		// ------ Проверка прав ------
		const requiredPerms = command.help.defaultMemberPermissions
			? command.help.defaultMemberPermissions.filter(
					(perm) => !interaction.member.permissions.has(perm),
			  )
			: [];
		if (
			!interaction.member.permissions.has(permissions.Flags.Administrator) &&
			requiredPerms.length
		) {
			return bot.functions.error(
				interaction,
				`Вы должны иметь следующие права, чтобы использовать данную команду:
> ${requiredPerms.map((perm) => `**\`${permissions[perm]}\`**`).join(" / ")}`,
				{ messageOptions: { ephemeral: true } },
			);
		}
		try {
			await command.run(interaction);
		} catch (error) {
			Logger.error(name, error);
			bot.functions.error(
				interaction,
				"Произошла какая-то внутренняя ошибка! Пожалуйста, свяжитесь с создателем бота.",
			);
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
