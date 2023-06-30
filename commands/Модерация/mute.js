const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	PermissionFlagsBits,
	SlashCommandStringOption,
	ButtonBuilder,
	ButtonStyle,
} = require("discord.js");
const _ = require("lodash");
const { muteReasons } = require("../../config");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	const [reason, duration] = interaction.options.getString("причина").split(":");

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", { command: this });
	}

	if (member.communicationDisabledUntilTimestamp > Date.now()) {
		return bot.functions.error(interaction, `${member} уже замучен!`, { command: this });
	}
	if (member.user.bot) {
		return bot.functions.error(interaction, "Это бот! Его нельзя замутить!", { command: this });
	}
	if (member.id === interaction.member.id) {
		return bot.functions.error(interaction, "Нельзя замутить себя!", { command: this });
	}
	if (!member.moderatable) {
		return bot.functions.error(interaction, "Я не могу замутить этого участника!", { command: this });
	}
	if (member.roles.highest.position >= interaction.member.roles.highest.position) {
		return bot.functions.error(interaction, "У этого участника роль выше или идентична вашей!", { command: this });
	}

	await interaction.deferReply();

	const punishment = await bot.functions.punish("mute", interaction.user, member, {
		reason,
		duration: parseInt(duration),
	});
	const endTimestamp = parseInt((Date.now() + punishment.duration) / 1000);

	const embed = new Embed()
		.setColor(punishment.color)
		.setTitle(punishment.name)
		.setDescription(
			`Участнику ${member} был выдан мут до <t:${endTimestamp}:f> (<t:${endTimestamp}:R>)
\`\`\`${punishment.reason}\`\`\``,
		)
		.setFooter({ text: `#${punishment.id}` });

	return interaction
		.editReply({
			embeds: [embed],
			components: [
				{
					type: 1,
					components: [
						new ButtonBuilder()
							.setCustomId(`${Date.now()}:revoke`)
							.setStyle(ButtonStyle.Danger)
							.setLabel("Отмена наказания"),
					],
				},
			],
		})
		.then((message) => {
			const collector = message.createMessageComponentCollector({ time: 40_000 });

			collector.on("collect", async (button) => {
				if (button.user.id !== interaction.user.id) {
					return bot.functions.error(button, "Вы не можете использовать это!", { messageOptions: { ephemeral: true } });
				}

				if (button.customId.includes("revoke")) {
					await button.deferUpdate();

					await bot.functions.punish("unmute", interaction.user, member, {
						reason,
						createCase: false,
						extra: { caseId: punishment.id },
					});

					await bot.database.cases.delete({ where: { id: punishment.id } });

					return message.delete();
				}
			});
			collector.on("end", () => message.edit({ embeds: [embed], components: [] }).catch(_.noop));
		});
};

module.exports.command = new SlashCommandBuilder()
	.setName("mute")
	.setDescription("Замутить участника.")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."))
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("причина")
			.setDescription("Причина мута")
			.setChoices(
				...muteReasons.map(([reason, duration]) => {
					return { name: reason, value: `${reason}:${duration}` };
				}),
			),
	)
	.setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 1_000,
	category: "Модерация",
	hideHelp: true,
};
