const { Colors, escapeMarkdown, time } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = async (voiceState, switched = false) => {
	// т.к. member и channel это геттеры, то получаю их самостоятельно
	// участник может выйти, а канал удалиться
	const member = await voiceState.guild.members.fetch(voiceState.id).catch(_.noop);
	const channel = voiceState.guild.channels.cache.get(voiceState.channelId);

	if (!member) return;

	if (!switched) {
		bot.functions.serverLog("voice", {
			content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} <@${
				voiceState.id
			}>`,
			embeds: [
				new Embed()
					.setColor(Colors.Red)
					.setAuthor({
						name: `${member.user.username} / ${voiceState.id}`,
						iconURL: member.user.displayAvatarURL(),
					})
					.setURL(channel.url)
					.setTitle("Выход из канала")
					.setDescription(`Канал ${channel} / **${escapeMarkdown(channel.name)}** / \`${channel.id}\``)
					.setTimestamp(null),
			],
		});

		if (voiceState.id === bot.user.id) {
			const player = bot.musicManager.players.get(voiceState.guild.id);
			if (player) {
				player.playerMessage
					?.edit({
						embeds: [
							new Embed(player.playerMessage.embeds[0].data)
								.setFields()
								.setDescription("Меня выгнали из канала. Воспроизведение окончено."),
						],
						components: [],
					})
					.catch(_.noop);

				player.textChannel
					?.send({
						embeds: [new Embed().setErrorTitle().setDescription("Меня выгнали из канала. Воспроизведение остановлено.")],
					})
					.catch(_.noop);

				player.destroyPlayer(false);
			}
		}
	}

	// Приватки
	if (channel.members.size === 0 && bot.cache.voiceChannels.has(channel.id)) {
		await bot.database.voiceChannels.delete({ where: { id: channel.id } }).catch(_.noop);
		await channel.delete().catch(_.noop);
	}
};
