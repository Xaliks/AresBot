const { SlashCommandBuilder, SlashCommandUserOption, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Paginator = require("../../system/structures/Paginator");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь") || interaction.user;
	const cases = [...bot.cache.cases.values()].filter((punishment) => punishment.userId === user.id);
	const pages = _.chunk(cases, 5);

	if (!cases.length) {
		return bot.functions.error(
			interaction,
			`У ${user.userId === interaction.user.id ? "вас" : "данного участника"} отсутствуют нарушения!`,
			{
				command: this,
			},
		);
	}

	const embed = new Embed()
		.setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
		.setFooter({
			text: `Нарушений: ${cases.length}
Мутов: ${cases.filter((punishment) => punishment.type === "mute").length} • Предупреждений: ${
				cases.filter((punishment) => punishment.type === "warn").length
			} • Банов: ${cases.filter((punishment) => punishment.type === "ban").length}`,
		})
		.setTimestamp(null);

	await updateEmbed(pages[0], embed);

	const paginator = new Paginator({
		sendOptions: { embeds: [embed] },

		pageSwitchFunction: async (page) => {
			await updateEmbed(pages.at(page - 1), embed);

			return { embeds: [embed] };
		},
		messageSendFunction: (sendOptions) => interaction.reply(sendOptions),
		messageEditFunction: (editOptions) => interaction.editReply(editOptions),

		totalPages: pages.length,
		restrictToId: interaction.user.id,
	});

	return paginator.start();
};

async function updateEmbed(page, embed) {
	embed.setFields();

	for (let i = 0; i < page.length; ++i) {
		const punishment = page[i];

		embed.addFields({
			name: `${punishment.id} • <t:${parseInt(punishment.date / 1_000)}:f> • ${bot.config.caseTypes[punishment.type]}`,
			value: `\`\`\`${escapeMarkdown(punishment.reason || "Причина не указана")}\`\`\``,
			inline: false,
		});
	}
}

module.exports.command = new SlashCommandBuilder()
	.setName("punishments")
	.setDescription("Просмотр нарушений пользователя.")
	.addUserOption(new SlashCommandUserOption().setRequired(false).setName("пользователь").setDescription("Пользователь."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Модерация",
	hideHelp: false,
};
