const { escapeMarkdown, time, PermissionFlagsBits } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = async (oldMessage, message) => {
	if (message.author.bot || message.guildId !== bot.config.GuildId) return;

	if (message.partial) await message.fetch(true).catch(_.noop);
	if (!message) return;

	if (oldMessage.content === message.content && !message.attachments.size && !message.stickers.size) {
		return;
	}
	if (message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return;

	const embed = new Embed()
		.setAuthor({ name: `${message.author.username} / ${message.author.id}`, iconURL: message.author.displayAvatarURL() })
		.setURL(message.url)
		.setTitle("Изменение сообщения")
		.setDescription(
			`Канал ${message.channel} / **${escapeMarkdown(message.channel.name)}** / \`${message.channel.id}\`
Дата написания сообщения: ${time(Math.round(message.createdTimestamp / 1_000), "d")} ${time(
				Math.round(message.createdTimestamp / 1_000),
				"T",
			)}
Изменено спустя: **${bot.functions.time(Date.now() - message.createdTimestamp)}**\n`,
		)
		.setTimestamp(null);

	const messageOptions = {
		content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} ${message.author}`,
		embeds: [embed],
		files: [],
	};

	const attachments = [];
	if (message.attachments.size) {
		attachments.push(...message.attachments.map((attachment) => `[Вложение ${attachment.name}]\n${attachment.url}`));
	}
	if (message.stickers.size) {
		attachments.push(...message.stickers.map((sticker) => `[Стикер ${sticker.name}]\n${sticker.url}`));
	}

	if (attachments.length) embed.data.description += `\`\`\`${attachments.join("\n\n")}\`\`\`\n`;

	if (oldMessage.content?.replace(/`+/g, "").trim().length) {
		if (oldMessage.content.replace(/`+/g, "").trim().length < 1000) {
			embed.addFields([
				{
					name: "До",
					value: `\`\`\`${oldMessage.content.replace(/`+/g, "").trim()}\`\`\``,
					inline: false,
				},
			]);
		} else {
			messageOptions.files.push({ name: `old_${oldMessage.id}.txt`, attachment: Buffer.from(oldMessage.content) });
		}
	}
	if (message.content.replace(/`+/g, "").trim().length) {
		if (message.content.replace(/`+/g, "").trim().length < 1000) {
			embed.addFields([
				{
					name: "После",
					value: `\`\`\`${message.content.replace(/`+/g, "").trim()}\`\`\``,
					inline: false,
				},
			]);
		} else {
			messageOptions.files.push({ name: `new_${message.id}.txt`, attachment: Buffer.from(message.content) });
		}
	}

	bot.functions.serverLog("messages", messageOptions);
};
