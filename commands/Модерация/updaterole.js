const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
	escapeMarkdown,
} = require("discord.js");
const { fetch } = require("undici");
const aresRoles = require("../../data/aresRoles");

module.exports.run = async (interaction) => {
	if (interaction.user.id !== "700242512660398134") return;
	const member = interaction.options.getMember("участник");
	if (!member) {
		return bot.functions.error(interaction, "Что-то произошло! Похоже, что пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const user = await bot.database.member.findFirst({
		where: { memberId: member.id },
	});
	if (!user.memberId) {
		return bot.functions.error(interaction, "Участник ни разу не подавал заявку на роль!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	await interaction.deferReply();

	let [role] = Object.keys(aresRoles.ids);
	for (const roleId in aresRoles.products) {
		const productId = aresRoles.products[roleId];
		if (productId) {
			const data = await fetch(
				`https://api.aresmine.ru:8080/payments/price?user=${user.aresNickname}&productId=${productId}`,
			).then((data) => data.json());

			if (data.finalPrice === 0) {
				role = roleId;
			} else break;
		}
	}

	await member.edit({
		nick: `${user.aresNickname}*`,
		roles: member._roles.filter((roleId) => !(roleId in aresRoles.ids)).concat(role),
	});

	await bot.database.member.update({
		where: { memberId: member.id },
		data: { aresRole: aresRoles.ids[role].toUpperCase() },
	});

	return interaction.editReply({
		content: `Обновил роль участника **${escapeMarkdown(user.aresNickname)}** на **${aresRoles.ids[role]}**!`,
		ephemeral: true,
	});
};

module.exports.help = {
	name: "updaterole",
	description: "Синхронизировать роль и ник с участником",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "участник",
			description: "Участник",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	defaultMemberPermissions: [PermissionFlagsBits.ModerateMembers],

	category: "Модерация",
	hideHelp: true,
};
