module.exports = async (player, track) => {
	if (!player.textChannel) return;

	const { embed, components } = bot.functions.updatePlayerMessage(player, track);

	player.playerMessage = await player.textChannel.send({ embeds: [embed], components }).catch(() => null);
};
