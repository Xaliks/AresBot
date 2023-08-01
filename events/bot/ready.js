const { SlashCommandBuilder, SlashCommandSubcommandBuilder } = require("discord.js");
const { fetch } = require("undici");
const { readdirSync } = require("node:fs");
const _ = require("lodash");
const Logger = require("../../system/structures/Logger");
const Embed = require("../../system/structures/Embed");

module.exports = async (client, isReload = false) => {
	loadFunctions();
	loadCommands();
	reloadInteractions();

	if (!isReload) {
		Logger.devLog("Ready", "Сохранение базы данных в кеш");
		await bot.database.$transaction(Object.keys(bot.cache).map((collection) => bot.database[collection].findMany()));

		const guild = bot.guilds.cache.get(bot.config.GuildId);

		guild.members.fetch().catch(_.noop);
		await guild.bans.fetch().catch(_.noop);
		await bot.application.commands.fetch().catch(_.noop);

		loadEvents();

		bot.musicManager.init(client, bot.config.lavalinkNodes);

		update(guild);
	} else loadEvents();

	Logger.log("Bot", `${client.user.username} запущен!`);
};

function update(guild) {
	removePunishments();
	updateOrders(guild);

	return setTimeout(() => update(guild), bot.config.BotUpdateCooldown);
}

async function updateOrders(guild) {
	const response = await fetch("https://site.aresmine.ru:8080/orders/last/15");

	try {
		const lastOrders = await response.json();

		for (const rawOrder of lastOrders.sort((a, b) => a.id - b.id)) {
			const order = {
				id: rawOrder.id,
				nickname: rawOrder.userName,
				productId: rawOrder.productId,
				productName: rawOrder.productName,
				promoId: rawOrder.promoId,
				price: rawOrder.finalPrice,
				createdAt: new Date(rawOrder.created),
				paidAt: new Date(rawOrder.paid),
				selectedServer: rawOrder.selectedServer,
				serverResponse: rawOrder.response,
				ip: rawOrder.ip,
			};

			if (!bot.temp.get("lastOrder")) {
				const lastMsgs = await guild.channels.cache.get(bot.config.logThreads.orders).messages.fetch();

				const [lastOrderId] = lastMsgs
					.map((msg) => parseInt(msg.content.match(/#\d+/)?.[0].slice(1)) || 0)
					.sort((a, b) => b - a);

				bot.temp.set("lastOrder", lastOrderId);
			}

			if (order.id <= bot.temp.get("lastOrder")) continue;
			bot.temp.set("lastOrder", order.id);

			const embed = new Embed()
				.setAuthor({ name: order.nickname, iconURL: `https://minotar.net/avatar/${order.nickname}/100` })
				.setTitle(order.productName)
				.addFields(
					{
						name: "Цена",
						value: `${order.price}₽`,
						inline: true,
					},
					{
						name: "Сервер",
						value:
							{ grief: "Классический гриф", hard: "Анархия" }[order.selectedServer] || order.selectedServer || "AresMine",
						inline: true,
					},
					{
						name: "Ответ от сервера",
						value: `\`\`\`json\n${order.serverResponse}\n\`\`\``,
						inline: false,
					},
				)
				.setTimestamp(order.createdAt);

			const cache = bot.cache.users.find((user) => user.aresNickname === order.nickname);
			if (cache) {
				const member = await guild.members.fetch(cache.id).catch(_.noop);
				if (member) {
					if (_.isEmpty(cache.discordUser)) cache.discordUser = member.user;
					embed.setFooter({ text: member.user.username, iconURL: member.user.displayAvatarURL() });

					await bot.functions.updateRole(member, cache.aresNickname);
				}
			}

			bot.functions.serverLog("orders", {
				content: `#${order.id}. Оплачен <t:${Math.round(order.paidAt.getTime() / 1_000)}:d> <t:${Math.round(
					order.paidAt.getTime() / 1_000,
				)}:T>`,
				embeds: [embed],
			});
		}
	} catch (error) {
		console.error(error);
	}
}

// Окончание нарушений
function removePunishments() {
	const punishments = [...bot.cache.cases.values()]
		.filter(
			(punishment) =>
				!punishment.ended &&
				punishment.duration &&
				punishment.date.getTime() + punishment.duration - Date.now() < bot.config.BotUpdateCooldown,
		)
		.sort((punishment1, punishment2) => punishment1.id - punishment2.id);

	for (const punishment of punishments) {
		let reason = "Окончание мута";
		if (punishment.type === "ban") reason = "Окончание бана";

		setTimeout(async () => {
			const { discordUser: moderator } = await bot.functions.makeCache("users", punishment.moderatorId);
			const { discordUser: punished } = await bot.functions.makeCache("users", punishment.userId);

			await bot.functions.punish(`auto_un${punishment.type}`, moderator, punished, {
				duration: punishment.duration,
				reason: punishment.reason ? `${reason} — ${punishment.reason}` : reason,
				sendMember: false,
				createCase: false,
				extra: { caseId: punishment.id, caseDate: punishment.date },
			});
		}, punishment.date.getTime() + punishment.duration - Date.now());
	}
}

// Загрузка функций
function loadFunctions() {
	bot.functions = {};

	for (const file of readdirSync("./system/functions/")) {
		delete require.cache[require.resolve(`../../system/functions/${file}`)];

		bot.functions[file.slice(0, -3)] = require(`../../system/functions/${file}`);
	}
}

// Загрузка команд
function loadCommands() {
	bot.commands.clear();

	// Загрузка слэш-команд
	const subCommands = {};
	for (const category of readdirSync("./commands")) {
		for (const file of readdirSync(`./commands/${category}`)) {
			delete require.cache[require.resolve(`../../commands/${category}/${file}`)];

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

	Logger.devLog("Ready", "Команды загружены");
}

// Загрузка ивентов
function loadEvents() {
	let count = 0;
	for (const category of readdirSync("./events")) {
		for (const file of readdirSync(`./events/${category}`)) {
			const eventName = file.slice(0, -3);

			try {
				count++;

				if (category === "music") bot.musicManager.removeListener(eventName, require(`../${category}/${file}`));
				else bot.removeListener(eventName, require(`../${category}/${file}`));

				delete require.cache[require.resolve(`../${category}/${file}`)];

				if (category === "music") bot.musicManager.on(eventName, require(`../${category}/${file}`));
				else bot.on(eventName, require(`../${category}/${file}`));
			} catch (error) {
				Logger.error(`Events / ${eventName}`, error);
			}
		}
	}

	Logger.devLog("Ready", `Загружено ${count} ивентов`);
}

// Перезагрузка интеракций
function reloadInteractions() {
	let count = 0;
	for (const file of readdirSync("./interactions")) {
		count++;
		delete require.cache[require.resolve(`../../interactions/${file}`)];
	}

	Logger.devLog("Ready", `Перезагружено ${count} интеракций`);
}
