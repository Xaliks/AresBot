const { escapeMarkdown, time } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (oldUser, user) => {
	if (user.bot) return;

	const member = await bot.guilds.cache.get(bot.config.GuildId).members.fetch(user.id);
	if (member) {
		await bot.functions.makeCache("users", user.id);

		const embed = new Embed()
			.setAuthor({ name: `${user.username} / ${user.id}`, iconURL: user.displayAvatarURL() })
			.setURL("https://discord.gg/wXKHjXp")
			.setTitle("Пользователь обновлён")
			.setTimestamp(null);

		const messageOptions = {
			content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} ${user}`,
			embeds: [embed],
		};

		// [TODO] после обновы дискорда изменить на username
		if (oldUser.tag !== user.tag) {
			embed.addFields({
				name: "Изменён никнейм",
				value: `>	${escapeMarkdown(oldUser.tag)}
:arrow_down:
> ${escapeMarkdown(user.tag)}`,
				inline: false,
			});
		}

		// Если изменён серверный аватар
		if (oldUser.avatar !== user.avatar) {
			embed.addFields({
				name: "Изменён аватар",
				value: `> ${oldUser.displayAvatarURL({ extension: "png" })}
:arrow_down:
> ${user.displayAvatarURL({ extension: "png" })}`,
				inline: false,
			});
		}

		if (embed.data.fields?.length) bot.functions.serverLog("users", messageOptions);
	}
};
