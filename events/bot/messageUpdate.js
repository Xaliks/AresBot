const { Colors, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = (oldMessage, message) => {
	if (
		oldMessage.content === message.content &&
		!message.attachments.size &&
		!message.stickers.size
	) {
		return;
	}
	if (message.author.bot) return;
	if (
		!["690122364834545666", "951927272003231854", "690170378365960226"].includes(message.channel.id)
	) {
		return;
	}

	const attachments = [];
	if (message.attachments.size) {
		message.attachments.each((attachment) => {
			attachments.push(`[Вложение ${attachment.name}]\n${attachment.url}`);
		});
	}
	if (message.stickers.size) {
		message.stickers.each((sticker) => {
			attachments.push(`[Стикер ${sticker.name}]\n${sticker.url}`);
		});
	}

	bot.functions.log("message", {
		embeds: [
			new Embed()
				.setTitle("Сообщение изменено")
				.setURL(message.url)
				.setThumbnail(message.author.displayAvatarURL({ size: 4096 }))
				.setColor(Colors.Orange)
				.addFields([
					{
						name: "До",
						value: `\`\`\`${
							oldMessage.content.replace(/`+/g, "").slice(0, 1000).trim() || "Нет контента"
						}\`\`\``,
						inline: false,
					},
					{
						name: "После",
						value: `\`\`\`${
							message.content.replace(/`+/g, "").slice(0, 1000).trim() || "Нет контента"
						}\`\`\``,
						inline: false,
					},
					{
						name: "Участник",
						value: `${message.author} (**${escapeMarkdown(message.author.tag)}** - \`${
							message.author.id
						}\`)`,
						inline: false,
					},
					{
						name: "Канал",
						value: `${message.channel} (**${escapeMarkdown(message.channel.name)}** - \`${
							message.channel.id
						}\`)`,
						inline: false,
					},
					{
						name: "Дополнительно",
						value: `\`\`\`${attachments.join("\n\n") || "Нет вложений"}\`\`\``,
						inline: false,
					},
				]),
		],
	});
};
