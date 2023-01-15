const { SlashCommandBuilder, SlashCommandUserOption, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const member = interaction.options.getMember("участник");
	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (member.user.bot) {
		return bot.functions.error(interaction, "Это бот! Его нельзя взломать!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	await interaction.reply({
		content: `Взламываем ${member}... \`0%\``,
	});

	let success = true;

	const percents = [10, 20, 25, 30, 50, 70, 90, 95];
	for (let i = 0; i < percents.length; i++) {
		const randomNumber = _.random(10);

		if (randomNumber === 0) success = false;

		_.delay(async () => {
			if (i === percents.length - 1) {
				await interaction.editReply({
					content: `Взламываем ${member}... \`${percents[i]}%\``,
				});
			} else {
				if (!success) {
					return interaction.editReply({
						content: `Вы не смогли взломать ${member}...`,
					});
				}

				return interaction.editReply({
					embeds: [
						new Embed()
							.setAuthor({ name: member.user.tag, iconURL: member.user.displayAvatarURL() })
							.setTitle("Взлом прошёл успешно!")
							.setDescription(
								`**${escapeMarkdown(member.user.username)}**
		> ID: **${member.id}**
		> Дата создания: **${new Date(member.user.createdTimestamp).toLocaleDateString()}**
		> **[Ссылка](https://youtu.be/dQw4w9WgXcQ)** на архив с 18+ фотками`,
							)
							.setFooter({ text: "Не принимайте это всерьёз!" }),
					],
				});
			}
		}, 500);
	}
};

module.exports.command = new SlashCommandBuilder()
	.setName("hack")
	.setDescription("Взлом участников сервера (Шутка).")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 10_000,
	category: "Фан",
	hideHelp: false,
};
