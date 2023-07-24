module.exports = (player, track, exception) => {
	bot.functions.error(player.playerMessage || player.textChannel, exception.message);
};
