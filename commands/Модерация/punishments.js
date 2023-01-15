const { SlashCommandBuilder, SlashCommandUserOption } = require("discord.js");
const _ = require("lodash");
const Paginator = require("../../system/structures/Paginator");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь") || interaction.user;
	const Punishments = await bot.database.punishment.findMany({ where: { userId: user.id } });
	const pages = _.chunk(Punishments, 4);

	if (!Punishments.length) {
		return bot.functions.error(
			interaction,
			`У ${user.userId === interaction.user.id ? "вас" : "данного участника"} отсутствуют нарушения!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	const embed = new Embed().setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() });

	await updateEmbed(pages[0], embed);

	const paginator = new Paginator({
		sendOptions: {
			content: `Страница: \`1 / ${pages.length}\``,
			embeds: [embed],
		},

		pageSwitchFunction: async (page) => {
			await updateEmbed(pages.at(page - 1), embed);

			return { content: `Страница: \`${page} / ${pages.length}\``, embeds: [embed] };
		},
		messageSendFunction: (sendOptions) => interaction.reply(sendOptions),
		messageEditFunction: (editOptions) => interaction.editReply(editOptions),

		totalPages: pages.length,
		restrictToId: interaction.user.id,
	});

	return paginator.start();
};

async function updateEmbed(page, embed) {
	embed.data.fields = [];

	for (let i = 0; i < page.length; ++i) {
		const punish = page[i];
		const moderator = await bot.users.fetch(punish.moderatorId).catch(_.noop);

		const field = {
			name: `${punish.id} - ${["Мут", "Бан", "Кик", "Предупреждение", "Размут", "Разбан"][punish.type]}`,
			value: `Время: <t:${parseInt((punish.date - punish.duration) / 1000)}:R> ${
				punish.duration ? ` /  **\`${bot.functions.time(punish.duration)}\`**` : ""
			}
Модератор: **\`${moderator?.tag || "НЕИЗВЕСТНО"}\`**`,
		};

		if (punish.reason) {
			field.value += `\nНарушение: \`\`\` ${punish.reason} \`\`\``;
		}

		embed.data.fields.push(field);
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
