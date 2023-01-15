const { SlashCommandBuilder } = require("discord.js");
const os = require("node:os");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	return interaction.reply({
		embeds: [
			new Embed()
				.setTitle(bot.user.username)
				.setThumbnail(bot.user.displayAvatarURL())
				.addFields([
					{
						name: "Система",
						value: `> ЦП: **${os.cpus()[0].model}** (${bot.functions.plural(os.cpus().length, ["ядро", "ядра", "ядер"])})
> Использование ОЗУ: **\`${(process.memoryUsage().rss / 1048576).toFixed(1)} MB\`**
> Время работы: **<t:${parseInt((Date.now() - bot.uptime) / 1000)}:R>**`,
						inline: false,
					},
					{
						name: "Бот",
						value: `> Пинг | Ответ от Discord: **\`${Date.now() - interaction.createdTimestamp} мс.\`** | **\`${
							bot.ws.ping
						} мс.\`**
> Кол-во команд: **\`${bot.commands.size}\`**`,
						inline: false,
					},
					{
						name: "Разработчики",
						value: "**Xaliks** | Разработчик (<@700242512660398134>)",
						inline: false,
					},
				]),
		],
	});
};

module.exports.command = new SlashCommandBuilder().setName("bot-info").setDescription("Информация о боте.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Информация",
	hideHelp: false,
};
