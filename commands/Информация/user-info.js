const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	escapeMarkdown,
} = require("discord.js");
const Embed = require("../../system/structures/Embed");
const emojis = require("../../data/emojis.json");
const activityTypes = require("../../data/activityTypes");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");

	const embed = new Embed()
		.setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL() })
		.setThumbnail(member.avatar ? member.avatarURL() : member.user.displayAvatarURL())
		.setFooter({ text: `ID: ${member.id}` });

	const clientStatuses = Object.keys(member.presence?.clientStatus || {});
	if (clientStatuses.length) {
		embed.data.description = clientStatuses
			.map((status) => {
				return (
					emojis[`status_${member.presence.clientStatus[status]}`] +
					{ desktop: "Компьютер", web: "Браузер", mobile: "Мобильное приложение" }[status]
				);
			})
			.join(" | ");

		const activities = [];
		for (const activity of member.presence.activities) {
			if (activity.type === 4) {
				embed.addField(
					"Пользовательский статус",
					(activity.emoji?.toString() || "") + escapeMarkdown(activity.state?.trim() || ""),
				);
			} else {
				activities.push(
					`${activityTypes[activity.type]} **${escapeMarkdown(activity.name.trim())}**`,
				);
			}
		}

		if (activities.length) embed.addField("Активность", activities.join("\n"));
	}

	if (member.roles.cache.size > 1) {
		const roles = member.roles.cache
			.sort((a, b) => b.rawPosition - a.rawPosition)
			.toJSON()
			.slice(0, -1);

		embed.addField(`Роли [\`${roles.length}\`]`, roles.join(" "), false);
	} else embed.addField("\u2063", "\u2063", false);

	embed.setColor(member.displayColor);
	embed.addField(
		"Присоединился к серверу",
		`<t:${parseInt(member.joinedTimestamp / 1000)}:R>`,
		true,
	);

	if (!member?.displayColor) embed.setColor(member.user.hexAccentColor);
	embed.addField("Аккаунт создан", `<t:${parseInt(member.user.createdTimestamp / 1000)}:R>`, true);

	return interaction.reply({ embeds: [embed] });
};

module.exports.help = {
	name: "user-info",
	description: "Информация об участнике",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "участник",
			description: "Участник",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	cooldown: 10000, // 10 сек
	category: "Информация",
};
