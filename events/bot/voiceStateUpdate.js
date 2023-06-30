module.exports = async (oldState, newState) => {
	if (![oldState.guild.id, newState.guild.id].every((id) => id === bot.config.GuildId)) return;

	await bot.functions.makeCache("users", newState.id);

	if (!oldState.channel && newState.channel) {
		bot.emit("voiceChannelJoin", newState);
	}

	if (oldState.channel && !newState.channel) {
		bot.emit("voiceChannelLeave", oldState);
	}

	if (oldState.channel && newState.channel && oldState.channelId !== newState.channelId) {
		bot.emit("voiceChannelSwitch", oldState, newState);
	}
};
