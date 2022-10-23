const { escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = (oldMember, newMember) => {
	if (newMember.guild.id !== process.env.BOT_GUILD) return;
	if (newMember.user.bot) return;

	if (oldMember.nickname !== newMember.nickname) {
		bot.functions.log("member", {
			embeds: [
				new Embed()
					.setTitle("Никнейм изменён")
					.setThumbnail(newMember.user.displayAvatarURL({ size: 4096 }))
					.setDescription(
						`Старый никнейм: **${escapeMarkdown(oldMember.nickname || "") || "`-`"}**
Новый никнейм: **${escapeMarkdown(newMember.nickname || "") || "`-`"}**`,
					)
					.addFields([
						{
							name: "Участник",
							value: `${newMember} (**${escapeMarkdown(newMember.user.tag)}** - \`${
								newMember.id
							}\`)`,
							inline: false,
						},
					]),
			],
		});
	}

	const addedRoles = newMember._roles.filter((id) => !oldMember.roles.cache.has(id));
	const removedRoles = oldMember._roles.filter((id) => !newMember.roles.cache.has(id));
	if (addedRoles.length || removedRoles.length) {
		bot.functions.log("member", {
			embeds: [
				new Embed()
					.setTitle("Обновлены роли участника")
					.setThumbnail(newMember.user.displayAvatarURL({ size: 4096 }))
					.setDescription(
						`Роли убраны: **${removedRoles.map((id) => `<@&${id}>`).join(" | ") || "`-`"}**
Роли добавлены: **${addedRoles.map((id) => `<@&${id}>`).join(" | ") || "`-`"}**`,
					)
					.addFields([
						{
							name: "Участник",
							value: `${newMember} (**${escapeMarkdown(newMember.user.tag)}** - \`${
								newMember.id
							}\`)`,
							inline: false,
						},
					]),
			],
		});
	}
};
