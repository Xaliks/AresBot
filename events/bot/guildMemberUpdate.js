const { escapeMarkdown, time } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (oldMember, newMember) => {
	if (newMember.guild.id !== bot.config.GuildId) return;

	const embed = new Embed()
		.setAuthor({ name: `${newMember.user.username} / ${newMember.id}`, iconURL: newMember.user.displayAvatarURL() })
		.setURL("https://discord.gg/wXKHjXp")
		.setTitle("Участник обновлён")
		.setTimestamp(null);

	const messageOptions = {
		content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} ${newMember}`,
		embeds: [embed],
	};

	// Если старый ник отличается от нового ника
	if (oldMember.nickname !== newMember.nickname) {
		embed.addFields({
			name: "Изменён серверный никнейм",
			value: `> ${escapeMarkdown(oldMember.displayName)}
:arrow_down:
> ${escapeMarkdown(newMember.displayName)}`,
			inline: false,
		});
	}

	// Если изменён серверный аватар
	if (oldMember.avatar !== newMember.avatar) {
		embed.addFields({
			name: "Изменён серверный аватар",
			value: `> ${oldMember.displayAvatarURL({ extension: "png" })}
:arrow_down:
> ${newMember.displayAvatarURL({ extension: "png" })}`,
			inline: false,
		});
	}

	const addedRoles = newMember.roles.cache.filter((role) => !oldMember.roles.cache.has(role.id));
	const removedRoles = oldMember.roles.cache.filter((role) => !newMember.roles.cache.has(role.id));

	// Если участнику были добавлены роли
	if (addedRoles.size) {
		embed.addFields({ name: "Добавлены роли", value: `* ${addedRoles.toJSON().join(" / ")}`, inline: false });
	}

	// Если у участника были удалены роли
	if (removedRoles.size) {
		embed.addFields({ name: "Удалены роли", value: `* ${removedRoles.toJSON().join(" / ")}`, inline: false });
	}

	if (embed.data.fields?.length) bot.functions.serverLog("users", messageOptions);
};
