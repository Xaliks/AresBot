module.exports = (player) => {
	const channel = bot.channels.cache.get(player.textChannel);

	channel.send({ content: "` ⏹️ ` Достигнут конец очереди воспроизведения! Выхожу с канала." });
	return player.destroy();
};
