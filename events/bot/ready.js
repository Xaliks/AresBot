const { ApplicationCommandType, Routes, Colors, escapeMarkdown, ApplicationCommand } = require("discord.js");
const _ = require("underscore");
const { fetch } = require("undici");
const { readdirSync } = require("node:fs");
const Embed = require("../../system/structures/Embed");
const Logger = require("../../system/structures/Logger");
const aresRoles = require("../../data/aresRoles");

module.exports = async (client) => {
	const guild = bot.guilds.cache.get(process.env.BOT_GUILD);

	await guild.members.fetch();
	const guildBans = await guild.bans.fetch({ cache: true });
	const botApplicationCommands = await bot.application.commands.fetch({ force: true });

	await global.bot.player.init(client.user.id);
	Logger.log("BOT", `Зашёл как ${client.user.tag}!`);
	console.log(" ");

	// Получение последних покупок ареса для синхронизации
	setInterval(async () => {
		const donates = await fetch("https://api.aresmine.ru:8080/orders/last/15").then((data) => data.json());

		for (const donate of donates) {
			const roleId = Object.entries(aresRoles.ids).find(([, name]) => name.toUpperCase() === donate.productName)?.[0];
			if (!roleId) return;

			const user = await bot.database.member.findFirst({
				where: {
					aresNickname: donate.userName,
				},
			});
			if (!user) return;

			const member = guild.members.cache.get(user.memberId);
			if (member) {
				member.edit({
					aresNickname: `${donate.userName}*`,
					roles: member._roles.filter((roleId) => !(roleId in aresRoles.ids)).concat(roleId),
				});
			}
		}
	}, 30000);

	// Разбан забаненных
	const bannedUsers = await bot.database.punishment.findMany({
		orderBy: { caseId: "desc" },
		where: { type: 1, duration: { gt: 0 } },
		distinct: ["userId"], // фильтр уникальных userId
	});
	bannedUsers.forEach((punishment) => {
		const guildBan = guildBans.get(punishment.userId);
		if (!guildBan) return;

		bot.functions.setTimeout(() => {
			bot.functions.log("punishments", {
				embeds: [
					new Embed()
						.setAuthor({
							name: guildBan.user.tag,
							iconURL: guildBan.user.displayAvatarURL(),
						})
						.setTitle("Авто-разбан")
						.setDescription(
							`**Участник**: ${guildBan.user} (${escapeMarkdown(guildBan.user.tag)} \`${guildBan.user.id}\`)`,
						)
						.setFooter({ text: String(punishment.caseId) })
						.setColor(Colors.Green),
				],
			});

			return bot.rest.delete(Routes.guildBan(process.env.BOT_GUILD, punishment.userId), {
				reason: "Авто-разбан",
			});
		}, punishment.date + punishment.duration - Date.now());
	});

	// Загрузка команд
	const subCommands = {};

	for (const category of readdirSync("./commands/")) {
		for (const file of readdirSync(`./commands/${category}`)) {
			const interaction = require(`../../commands/${category}/${file}`);

			// Это Подкоманда?
			if (interaction.help.topCommandName) {
				const topCommand = subCommands[interaction.help.topCommandName] || {
					type: ApplicationCommandType.ChatInput,
					name: interaction.help.topCommandName,
					options: [],
				};

				bot.commands.set(`${interaction.help.topCommandName}-${interaction.help.name}`, interaction);

				Logger.log(
					`COMMANDS / ${category} / ${topCommand.name}`,
					`Загружена команда ${Logger.color([36, 39])(interaction.help.name)}`,
				);

				topCommand.options.push(interaction.help);

				subCommands[topCommand.name] = topCommand;
			}
			// Это обычная команда?
			else if (interaction.help.type === ApplicationCommandType.ChatInput) {
				bot.commands.set(interaction.help.name, interaction);

				if (isNewCommand(interaction.help)) {
					await bot.application.commands.create(interaction.help);
				}

				Logger.log(`COMMANDS / ${category}`, `Загружена команда ${Logger.color([36, 39])(interaction.help.name)}`);
			}
		}
	}

	// Загрузка подкоманд
	for (const subCommandName in subCommands) {
		const command = subCommands[subCommandName];

		const data = {
			type: ApplicationCommandType.ChatInput,
			name: subCommandName,
			description: String(command.options.length),
			options: command.options,
		};

		if (isNewCommand(data)) {
			await bot.application.commands.create(data);
		}

		Logger.log("COMMANDS", `Загружена команда ${Logger.color([36, 39])(subCommandName)}`);
	}

	function isNewCommand(botCommand) {
		const applicationCommand = botApplicationCommands.find(
			(applicationCommand) => applicationCommand.name === botCommand.name,
		);
		if (!applicationCommand) return true;

		return !_.isEqual(
			new ApplicationCommand(bot, applicationCommand),
			new ApplicationCommand(bot, { ...applicationCommand, ...botCommand }),
		);
	}
};
