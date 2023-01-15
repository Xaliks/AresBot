const { Colors, GuildMember, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../structures/Embed");
const time = require("./time");
const serverLog = require("./serverLog");

module.exports = async (
	interaction,
	type, // 0 - Мут; 1 - Бан; 2 - Кик; 3 - Варн; 4 - Размут; 5 - Разбан
	member,
	{ reason, duration, deleteDays } = {},
) => {
	await interaction.deferReply();

	const lastGuildPunishment = await bot.database.punishment.findFirst({ orderBy: { caseId: "desc" } });
	const punishment = {
		caseId: lastGuildPunishment?.caseId + 1 || 1,
		type: ["Мут", "Бан", "Кик", "Предупреждение", "Размут", "Разбан"][type],
		color: [Colors.Yellow, Colors.Red, Colors.Orange, null, Colors.Green, Colors.Green][type],
	};

	if (type === 0) {
		punishment.description = `Участник ${member} снова сможет писать в чат <t:${parseInt(
			(Date.now() + duration) / 1000,
		)}:R>.`;
		punishment.memberDescription = `Вас замутили на сервере **${
			interaction.guild.name
		}**! Вы снова сможете писать в чат <t:${parseInt((Date.now() + duration) / 1000)}:R>.`;
		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;
			punishment.memberDescription += `\nПричина \`\`\` ${reason} \`\`\``;
		}
	}

	if (type === 1) {
		if (member instanceof GuildMember) {
			member = member.user;
			punishment.description = `Пользователь **${escapeMarkdown(member.tag)}** был забанен`;

			punishment.memberDescription = `Вы были забанены на сервере **${interaction.guild.name}**!`;
		} else {
			member = await bot.users.fetch(member);
			punishment.description = `Пользователь **${escapeMarkdown(member.tag)}** был забанен`;
		}

		if (duration) {
			punishment.description += `! Разбан <t:${parseInt((Date.now() + duration) / 1000)}:R>`;
			if (punishment.memberDescription) {
				punishment.memberDescription += `! Разбан <t:${parseInt((Date.now() + duration) / 1000)}:R>`;
			}
		} else {
			punishment.description += " навсегда!";

			if (punishment.memberDescription) {
				punishment.memberDescription += " навсегда!";
			}
		}
		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;

			if (punishment.memberDescription) {
				punishment.memberDescription += `\nПричина \`\`\` ${reason} \`\`\``;
			}
		}
	}

	if (type === 2) {
		punishment.description = `Участник ${member} был изгнан с сервера!`;
		punishment.memberDescription = `Вас выгнали с сервера **${interaction.guild.name}**!`;

		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;
			punishment.memberDescription += `\nПричина \`\`\` ${reason} \`\`\``;
		}
	}

	if (type === 3) {
		punishment.description = `Участнику ${member} было выдано предупреждение!`;
		punishment.memberDescription = "Вам выдали предупреждение!";

		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;
			punishment.memberDescription += `\nПричина \`\`\` ${reason} \`\`\``;
		}
	}

	if (type === 4) {
		punishment.description = `Участник ${member} был размучен!`;
		punishment.memberDescription = `Вы были размучены на сервере **${interaction.guild.name}**!`;
		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;
			punishment.memberDescription += `\nПричина \`\`\` ${reason} \`\`\``;
		}
	}

	if (type === 5) {
		const user = await interaction.guild.bans.remove(
			member.id,
			`${interaction.user.tag} — ${reason || "Причина не указана"}`,
		);

		punishment.description = `Пользователь **${escapeMarkdown(user.tag)}** был разбанен!`;
		if (reason) {
			punishment.description += `\nПричина \`\`\` ${reason} \`\`\``;
		}
	}

	// Отправление сообщения участнику
	if (punishment.memberDescription) {
		await member
			.send({
				embeds: [
					new Embed()
						.setAuthor({
							name: interaction.user.tag,
							iconURL: interaction.user.displayAvatarURL(),
						})
						.setDescription(punishment.memberDescription)
						.setFooter({ text: String(punishment.caseId) })
						.setColor(punishment.color),
				],
			})
			.catch(_.noop);
	}

	switch (type) {
		case 0:
			member.timeout(duration, reason);
			break;
		case 1:
			interaction.guild.bans.create(member, {
				reason: `${interaction.user.tag} — ${reason || "Причина не указана"}`,
				deleteMessageSeconds: deleteDays * 24 * 60 * 60,
			});

			if (duration) {
				bot.functions.setTimeout(() => {
					serverLog("punishments", {
						embeds: [
							new Embed()
								.setAuthor({
									name: interaction.user.tag,
									iconURL: interaction.user.displayAvatarURL(),
								})
								.setTitle("Авто-разбан")
								.setDescription(
									`**Участник**: ${member} (${escapeMarkdown(member.user?.tag || member.tag)} \`${member.id}\`)`,
								)
								.setFooter({ text: String(punishment.caseId) })
								.setColor(Colors.Green),
						],
					});

					interaction.guild.bans.remove(member.id, "Авто-разбан");
				}, duration);
			}
			break;
		case 2:
			member.kick(reason, `${interaction.user.tag} — ${reason || "Причина не указана"}`);
			break;
		case 3:
			member.timeout(1000 * 60, `Предупреждение от ${interaction.user.tag} — ${reason || "Причина не указана"}`);
			break;
		case 4:
			member.timeout(null, `${interaction.user.tag} — ${reason || "Причина не указана"}`);
			break;

		default:
			break;
	}

	// Ответ на команду
	await interaction.editReply({
		embeds: [
			new Embed()
				.setAuthor({
					name: interaction.user.tag,
					iconURL: interaction.user.displayAvatarURL(),
				})
				.setTitle(punishment.type)
				.setDescription(punishment.description)
				.setFooter({ text: String(punishment.caseId) })
				.setColor(punishment.color),
		],
	});
	// Лог
	serverLog("punishments", {
		embeds: [
			new Embed()
				.setAuthor({
					name: interaction.user.tag,
					iconURL: interaction.user.displayAvatarURL(),
				})
				.setTitle(punishment.type)
				.setDescription(
					`**Участник**: ${member} (${escapeMarkdown(member.user?.tag ?? member.tag)} \`${member.id}\`)${
						duration ? `\n**Длительность**: ${time(duration)} / <t:${parseInt((Date.now() + duration) / 1000)}:R>` : ""
					}${reason ? `\n**Причина**: \`\`\` ${reason} \`\`\`` : ""}`,
				)
				.setFooter({ text: String(punishment.caseId) })
				.setColor(punishment.color),
		],
	});

	await bot.database.punishment.create({
		data: {
			caseId: punishment.caseId,
			type,
			reason,
			duration,
			moderatorId: interaction.user.id,
			userId: member.id,
			date: Date.now(),
		},
	});
};
