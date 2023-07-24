module.exports = async (player, track) => {
	if (!player.playerMessage) return;

	const { embed, components } = bot.functions.updatePlayerMessage(player, track);

	player.playerMessage = await player.playerMessage.edit({ embeds: [embed], components }).catch(() => null);
};
