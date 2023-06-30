const { Colors, time } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = (member) => {
	if (member.guild.id !== bot.config.GuildId) return;

	bot.functions.serverLog("users", {
		content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")}`,
		embeds: [
			new Embed()
				.setColor(Colors.Red)
				.setAuthor({ name: `${member.user.username} / ${member.id}`, iconURL: member.user.displayAvatarURL() })
				.setURL("https://discord.gg/wXKHjXp")
				.setTitle("Выход с сервера")
				.setDescription(
					`Пробыл на сервере: **${bot.functions.time(Date.now() - member.joinedTimestamp)}**
Аккаунт создан: ${time(member.user.createdAt, "f")} ${time(member.user.createdAt, "R")}
Роли: ${member.roles.cache.toJSON().sort((a, b) => b.rawPosition - a.rawPosition)}`,
				)
				.setFooter({ text: `Участников на сервере: ${member.guild.memberCount.toLocaleString()}` })
				.setTimestamp(null),
		],
	});
};
