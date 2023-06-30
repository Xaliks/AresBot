const { GuildMember, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../structures/Embed");
const time = require("./time");
const serverLog = require("./serverLog");

async function punish(
	type,
	moderator,
	member,
	{ reason, duration, sendMember = true, sendLog = true, createCase = true, incrementTime = true, extra = {} } = {},
) {
	const guild = bot.guilds.cache.get(bot.config.GuildId);

	let user = member;
	if (!(member instanceof GuildMember)) member = await guild.members.fetch(member).catch(_.noop);
	if (member instanceof GuildMember) user = member.user;
	if (!user.id) user = await bot.users.fetch(user).catch(_.noop);

	const toMemberDescriptions = {
		mute: `Вас замутили на сервере **${guild.name}**!`,
		warn: `Вам выдали предупреждение на сервере **${guild.name}**!`,
		kick: `Вы были изгнаны с сервера **${guild.name}**!`,
		ban: `Вы были забанены на сервере **${guild.name}**!`,
		unmute: `Вы были размучены на сервере **${guild.name}**!`,
	};

	const action = {
		id: extra.caseId || (bot.cache.cases.last().id || 0) + 1,
		type,
		moderatorId: moderator.id,
		userId: user?.id || user,
		name: bot.config.caseTypes[type],
		color: bot.config.caseColors[type],
		duration,
		reason: reason || "Причина не указана",
		toMember: toMemberDescriptions[type],
		logReason: `${moderator.username} — ${reason || "Причина не указана"}`,
		date: new Date(),
	};

	if (action.duration) {
		if (incrementTime) {
			const punishmentCount =
				bot.cache.cases.filter(
					(punishment) =>
						punishment.userId === action.userId && punishment.reason === action.reason && punishment.type !== "warn",
				).size + 1;

			action.duration *= punishmentCount / 2; // Умножаем на количество действий пользователя с такой же причиной
			action.duration = Math.round(action.duration); // Округляем
		}

		action.toMember += `\n> Окончание: <t:${parseInt((Date.now() + action.duration) / 1000)}:R>`;
		action.logReason += `; Окончание ${new Date(Date.now() + action.duration).toLocaleString("ru-RU")}`;
	}
	action.toMember += `\nПричина \`\`\`${action.reason}\`\`\``;

	// Отправление сообщения участнику
	if (sendMember) {
		await user
			.send({
				embeds: [
					new Embed()
						.setAuthor({ name: moderator.username, iconURL: moderator.displayAvatarURL() })
						.setTitle(action.name)
						.setDescription(action.toMember)
						.setFooter({ text: `${action.id}` })
						.setColor(action.color),
				],
			})
			.catch(_.noop);
	}

	// Выдаем наказание
	switch (type) {
		case "mute":
			await member.timeout(action.duration, action.logReason).catch(_.noop);

			if (action.duration && action.duration < bot.config.BotUpdateCooldown) {
				setTimeout(async () => {
					await punish("auto_unmute", moderator, member, {
						duration,
						reason: `Окончание мута — ${action.reason}`,
						sendMember: false,
						createCase: false,
						extra: { caseId: action.id, caseDate: action.date },
					});
				}, action.duration);
			}
			break;
		case "warn":
			await member.timeout(15_000, action.logReason).catch(_.noop);
			break;
		case "ban":
			await guild.bans.create(action.userId, {
				reason: action.logReason,
				deleteMessageSeconds: extra.deleteDays * 24 * 60 * 60,
			});

			if (action.duration && action.duration < bot.config.BotUpdateCooldown) {
				setTimeout(async () => {
					await punish("auto_unban", moderator, user, {
						duration,
						reason: `Окончание бана — ${action.reason}`,
						sendMember: false,
						createCase: false,
						extra: { caseId: action.id, caseDate: action.date },
					});
				}, action.duration);
			}
			break;
		case "kick":
			await guild.members.kick(action.userId, action.logReason).catch(_.noop);
			break;
		case "unmute":
		case "auto_unmute":
			await member?.timeout(null, action.logReason).catch(_.noop);

			if (extra.caseId) await bot.database.cases.update({ where: { id: extra.caseId }, data: { ended: true } });
			break;
		case "unban":
		case "auto_unban":
			await guild.bans.remove(action.userId, action.logReason).catch(_.noop);

			if (extra.caseId) await bot.database.cases.update({ where: { id: extra.caseId }, data: { ended: true } });
			break;

		default:
			break;
	}

	// Лог
	if (sendLog) {
		const embed = new Embed()
			.setAuthor({ name: moderator.username, iconURL: moderator.displayAvatarURL() })
			.setTitle(action.name)
			.setDescription(
				`**Нарушитель**: ${user} / ${escapeMarkdown(user.username)} / \`${user.id}\`
**Модератор**: ${moderator} / ${escapeMarkdown(moderator.username)} / \`${moderator.id}\``,
			)
			.setFooter({ text: `${action.id}` })
			.setColor(action.color);

		if (action.duration) embed.data.description += `\n> **Длительность**: ${time(action.duration)}`;
		if (extra.caseDate) {
			embed.data.description += `\n> **Дата**: <t:${parseInt(extra.caseDate.getTime() / 1_000)}:d> <t:${parseInt(
				extra.caseDate.getTime() / 1_000,
			)}:T>`;
		}
		embed.data.description += `\n\`\`\`${action.reason}\`\`\``;

		serverLog("cases", { embeds: [embed] });
	}

	// Создание действия в базе
	if (createCase) {
		await bot.database.cases.create({
			data: {
				id: action.id,
				type,
				reason,
				duration: action.duration,
				moderatorId: moderator.id,
				userId: action.userId,
				date: action.date,
				ended: action.duration ? false : undefined,
			},
		});
	}

	return action;
}

module.exports = punish;
