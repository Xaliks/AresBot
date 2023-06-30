const { time, Colors } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = async (member) => {
	if (!member.id || member.guild.id !== bot.config.GuildId) return;

	bot.functions.serverLog("users", {
		content: `${time(Math.round(member.joinedTimestamp / 1_000), "d")} ${time(
			Math.round(member.joinedTimestamp / 1_000),
			"T",
		)} ${member}`,
		embeds: [
			new Embed()
				.setColor(Colors.Green)
				.setAuthor({ name: `${member.user.username} / ${member.id}`, iconURL: member.user.displayAvatarURL() })
				.setURL("https://discord.gg/wXKHjXp")
				.setTitle("Вход на сервер")
				.setDescription(
					`Аккаунт создан: ${time(member.user.createdAt, "f")} ${time(member.user.createdAt, "R")}
${member.joinedTimestamp - member.user.createdTimestamp < 12 * 60 * 60_000 ? "> :warning: __**Возможен твинк**__" : ""}`,
				)
				.setFooter({ text: `Участников на сервере: ${member.guild.memberCount.toLocaleString()}` })
				.setTimestamp(null),
		],
	});

	// Фикс прав приватки после перезахода
	const channels = [...bot.cache.voiceChannels.values()].filter((channel) =>
		channel.perms.some((permission) => permission.id === member.id),
	);
	for (const channel of channels) {
		await member.guild.channels
			.edit(channel.id, { permissionOverwrites: channel.perms }, "Перезаход участника")
			.catch(_.noop);
	}
};
