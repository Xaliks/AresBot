module.exports = async (player, track) => {
	if (!player.textChannel) return;

	const { embed, components } = bot.functions.updatePlayerMessage(player, track);

	return player.textChannel
		.send({ embeds: [embed], components })
		.then((message) => (player.messageId = message.id))
		.catch(() => null);
};
