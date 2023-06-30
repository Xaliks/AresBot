const { escapeMarkdown, time } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = (oldVoiceState, newVoiceState) => {
	bot.functions.serverLog("voice", {
		content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} <@${
			newVoiceState.id
		}>`,
		embeds: [
			new Embed()
				.setAuthor({
					name: `${newVoiceState.member.user.username} / ${newVoiceState.id}`,
					iconURL: newVoiceState.member.user.displayAvatarURL(),
				})
				.setURL(newVoiceState.channel.url)
				.setTitle("Переход в другой канал")
				.setDescription(
					`Старый канал ${oldVoiceState.channel} / **${escapeMarkdown(oldVoiceState.channel.name)}** / \`${
						oldVoiceState.channelId
					}\`
Новый канал ${newVoiceState.channel} / **${escapeMarkdown(newVoiceState.channel.name)}** / \`${newVoiceState.channelId}\``,
				)
				.setTimestamp(null),
		],
	});

	bot.emit("voiceChannelLeave", oldVoiceState, true);
	bot.emit("voiceChannelJoin", newVoiceState, true);
};
