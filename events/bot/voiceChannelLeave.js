const { Colors, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (member, channel) => {
	bot.functions.log("voiceState", {
		embeds: [
			new Embed()
				.setTitle("Участник покинул голосовой канал")
				.setThumbnail(member.user.displayAvatarURL({ size: 4096 }))
				.setColor(Colors.Red)
				.addFields([
					{
						name: "Участник",
						value: `${member} (**${escapeMarkdown(member.user.tag)}** - \`${member.id}\`)`,
						inline: false,
					},
					{
						name: "Канал",
						value: `${channel} (**${escapeMarkdown(channel.name)}** - \`${channel.id}\`)`,
						inline: false,
					},
				]),
		],
	});

	if (
		channel.parentId === process.env.BOT_GUILD_VOICEROOM_CATEGORY ||
		channel.id !== process.env.BOT_GUILD_VOICEROOM_CHANNEL
	) {
		if (channel.members.size === 0) {
			const { count } = await bot.database.voiceChannel
				.deleteMany({
					where: { channelId: channel.id },
				})
				.catch(() => null);

			if (count) channel.delete().catch(() => null);
		}
	}
};
