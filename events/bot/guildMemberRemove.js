const { Colors, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const time = require("../../system/functions/time");

module.exports = (member) => {
	bot.functions.serverLog("member", {
		embeds: [
			new Embed()
				.setTitle("Участник вышел")
				.setThumbnail(member.user.displayAvatarURL({ size: 4096 }))
				.setColor(Colors.Red)
				.setFooter({ text: `Участников на сервере: ${member.guild.memberCount}` })
				.setDescription(
					`Аккаунт создан: **<t:${parseInt(member.user.createdTimestamp / 1000)}:R>**
Пробыл на сервере: **${time(Date.now() - member.joinedTimestamp)}**
Роли: ${member.roles.cache
						.sort((a, b) => b.rawPosition - a.rawPosition)
						.map((role) => `<@&${role.id}>`)
						.join(" | ")}`,
				)
				.addFields([
					{
						name: "Участник",
						value: `${member} (**${escapeMarkdown(member.user.tag)}** - \`${member.id}\`)`,
						inline: false,
					},
				]),
		],
	});

	// Удаляем чела из базы
	return bot.database.member.deleteMany({
		where: {
			memberId: member.id,
		},
	});
};
