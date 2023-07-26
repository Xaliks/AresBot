module.exports = async (player, track) => {
	if (!player.messageId || !player.textChannel) return;

	const { embed, components } = bot.functions.updatePlayerMessage(player, track);

	return player.textChannel.messages
		.edit(player.messageId, { embeds: [embed], components })
		.catch(() => (player.messageId = null));
};
