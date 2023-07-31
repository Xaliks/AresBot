const { SlashCommandBuilder, SlashCommandUserOption, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const emojis = require("../../data/emojis.json");
const activityTypes = require("../../data/activityTypes");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");

	const embed = new Embed()
		.setAuthor({ name: member.user.displayName, iconURL: member.user.displayAvatarURL() })
		.setThumbnail(member.displayAvatarURL())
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
				activities.push(`${activityTypes[activity.type]} **${escapeMarkdown(activity.name.trim())}**`);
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
	embed.addField("Присоединился к серверу", `<t:${parseInt(member.joinedTimestamp / 1000)}:R>`, true);

	if (!member.displayColor) embed.setColor(member.user.hexAccentColor);
	embed.addField("Аккаунт создан", `<t:${parseInt(member.user.createdTimestamp / 1000)}:R>`, true);

	return interaction.reply({ embeds: [embed] });
};

module.exports.command = new SlashCommandBuilder()
	.setName("user-info")
	.setDescription("Информация об участнике.")
	.addUserOption(new SlashCommandUserOption().setRequired(false).setName("участник").setDescription("Участник."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Информация",
	hideHelp: false,
};
