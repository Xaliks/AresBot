const { SlashCommandBuilder, Colors, escapeMarkdown, time, SlashCommandSubcommandBuilder } = require("discord.js");
const { fetch } = require("undici");
const { readdirSync } = require("node:fs");
const Embed = require("../../system/structures/Embed");
const Logger = require("../../system/structures/Logger");
const aresRoles = require("../../data/aresRoles");

module.exports = async (client) => {
	Logger.log("BOT", `Зашёл как ${client.user.tag}!`);
	console.log(" ");

	const guild = bot.guilds.cache.get(process.env.BOT_GUILD);

	await bot.application.commands.fetch();
	await bot.player.init(client.user.id);
	await guild.members.fetch();

	loadCommands();
	await unbanBanned(guild);

	setInterval(async () => {
		const donates = await fetch("https://site.aresmine.ru:8080/orders/last/15").then((data) => data.json());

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
};

// Разбан забаненных
async function unbanBanned(guild) {
	const guildBans = await guild.bans.fetch();
	const bannedUsers = await bot.database.punishment.findMany({
		orderBy: { caseId: "desc" },
		where: { type: 1, duration: { gt: 0 } },
		distinct: ["userId"], // фильтр уникальных userId
	});

	for (const punishment of bannedUsers) {
		const guildBan = guildBans.get(punishment.userId);
		const bannedBy = await bot.users.fetch(punishment.moderatorId);

		if (guildBan && !guildBan.__timeout) {
			guildBan.__timeout = await bot.functions.setTimeout(async () => {
				await bot.functions.serverLog("punishments", {
					embeds: [
						new Embed()
							.setAuthor({
								name: guildBan.user.tag,
								iconURL: guildBan.user.displayAvatarURL(),
							})
							.setTitle("Авто-разбан")
							.setDescription(
								`**Участник**: ${guildBan.user} (${escapeMarkdown(guildBan.user.tag)} \`${guildBan.user.id}\`)
**Забанен**: ${bannedBy} (${escapeMarkdown(bannedBy.tag)} \`${bannedBy.id}\`)
**Бан был**: ${time(parseInt(punishment.date / 1_000), "R")} | **На**: \`${bot.functions.time(punishment.duration)}\``,
							)
							.setFooter({ text: String(punishment.caseId) })
							.setColor(Colors.Green),
					],
				});

				await guild.bans.remove(guildBan.user.id, "Окончание бана");
			}, punishment.date + punishment.duration - Date.now());
		}
	}
}

// Загрузка команд
function loadCommands() {
	// Загрузка слэш-команд
	const subCommands = {};
	for (const category of readdirSync("./commands")) {
		for (const file of readdirSync(`./commands/${category}`)) {
			const command = require(`../../commands/${category}/${file}`);

			// Это Подкоманда?
			if (command.command instanceof SlashCommandSubcommandBuilder) {
				const topCommand =
					subCommands[command.help.topCommandName] || new SlashCommandBuilder().setName(command.help.topCommandName);

				bot.commands.set(`${command.help.topCommandName}-${command.help.name}`, command);

				topCommand.addSubcommand(command.command);
				subCommands[topCommand.name] = topCommand;
			}
			// Это обычная команда?
			else if (command.command instanceof SlashCommandBuilder) bot.commands.set(command.help.name, command);
		}
	}
}
