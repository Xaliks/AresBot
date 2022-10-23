const { ApplicationCommandType, ApplicationCommandOptionType } = require("discord.js");
const Paginator = require("../../system/structures/Paginator");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь") || interaction.user;
	const Punishments = await bot.database.punishment.findMany({ where: { userId: user.id } });
	const pages = bot.functions.chunk(Punishments, 3);

	if (!Punishments.length) {
		return bot.functions.error(
			interaction,
			`У ${
				user.userId === interaction.user.id ? "вас" : "данного участника"
			} отсутствуют нарушения!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	const embed = new Embed()
		.setAuthor({ name: user.tag, iconURL: user.displayAvatarURL() })
		.setFooter({
			text: `Мутов: ${Punishments.filter((punish) => punish.type === 0).length}  •  Банов: ${
				Punishments.filter((punish) => punish.type === 1).length
			}`,
		});

	await updateEmbed(pages[0], embed);

	const paginator = new Paginator({
		sendOptions: {
			content: `Страница: \`1 / ${pages.length}\``,
			embeds: [embed],
		},

		pageSwitchFunction: async (page, message) => {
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
		const moderator = await bot.users.fetch(punish.moderatorId).catch(() => null);

		const field = {
			name: `${punish.caseId} - ${
				["Мут", "Бан", "Кик", "Предупреждение", "Размут", "Разбан"][punish.type]
			}`,
			value: `Модератор: **\`${moderator?.tag || "НЕИЗВЕСТНО"}\`**`,
		};

		if (punish.duration) {
			field.value = `Время: **\`${bot.functions.time(punish.duration)}\`** / <t:${parseInt(
				(punish.date - punish.duration) / 1000,
			)}:R>\n${field.value}`;
		}
		if (punish.reason) {
			field.value += `\nНарушение: \`\`\` ${punish.reason} \`\`\``;
		}

		embed.data.fields.push(field);
	}
}

module.exports.help = {
	name: "punishments",
	description: "Нарушения пользователя",
	type: ApplicationCommandType.ChatInput,
		options: [
		{
			name: "пользователь",
			description: "Пользователь",
			type: ApplicationCommandOptionType.User,
			required: false,
		},
	],

	cooldown: 10000, // 10 сек
	category: "Модерация",
};
