const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	escapeMarkdown,
} = require("discord.js");
const _ = require("underscore");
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

	const percents = [10, 20, 25, 30, 50, 66, 70, 90, 95, 100];
	for (let i = 0; i < percents.length; i++) {
		const randomNumber = _.random(10);

		if (randomNumber === 0) {
			await bot.functions.sleep(1000);
			success = false;

			break;
		}

		await bot.functions.sleep(500);
		await interaction.editReply({
			content: `Взламываем ${member}... \`${percents[i]}%\``,
		});
	}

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
};

module.exports.help = {
	name: "hack",
	description: "Взлом участников сервера (Шутка)",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "участник",
			description: "Участник, которого нужно взломать",
			type: ApplicationCommandOptionType.User,
			required: true,
		},
	],

	cooldown: 600000, // 1 минута
	category: "Фан",
};
