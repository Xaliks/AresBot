const { Colors, escapeMarkdown, time, PermissionFlagsBits } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (message) => {
	if (message.author?.bot || message.guildId !== bot.config.GuildId) return;

	if (message.partial) return;

	if (!message.content && !message.attachments.size && !message.stickers.size) return;
	if (message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return;

	const embed = new Embed()
		.setColor(Colors.Red)
		.setAuthor({ name: `${message.author.username} / ${message.author.id}`, iconURL: message.author.displayAvatarURL() })
		.setURL(message.channel.url)
		.setTitle("Удаление сообщения")
		.setDescription(`Канал ${message.channel} / **${escapeMarkdown(message.channel.name)}** / \`${message.channel.id}\`\n`)
		.setTimestamp(null);

	const messageOptions = {
		content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} ${message.author}`,
		embeds: [embed],
	};

	const attachments = [];
	if (message.attachments.size) {
		const messageAttachments = await bot.functions.getSavedFileLink(
			message.attachments.toJSON().filter((attachment) => attachment.size < 25_000_000),
		);

		if (messageAttachments.length) {
			attachments.push(...messageAttachments.map((attachment) => `[Вложение ${attachment.name}]\n${attachment.url}`));
		}
	}
	if (message.stickers.size) {
		attachments.push(...message.stickers.map((sticker) => `[Стикер ${sticker.name}]\n${sticker.url}`));
	}

	if (attachments.length) embed.data.description += `\n\`\`\`\n${attachments.join("\n\n")}\n\`\`\`\n`;

	if (message.content.replace(/`+/g, "").trim().length) {
		if (embed.data.description.length + message.content.replace(/`+/g, "").trim().length < 3950) {
			embed.data.description += `\n\`\`\`\n${message.content.replace(/`+/g, "").trim()}\n\`\`\``;
		} else {
			messageOptions.files = [{ name: `${message.id}.txt`, attachment: Buffer.from(message.content) }];
		}
	}

	bot.functions.serverLog("messages", messageOptions);
};
