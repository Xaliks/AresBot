module.exports = (oldState, newState) => {
	const newMember = newState.member;
	if (newMember.guild.id !== process.env.BOT_GUILD) return;

	if (!oldState.channel && newState.channel) {
		bot.emit("voiceChannelJoin", newMember, newState.channel);
	}

	if (oldState.channel && !newState.channel) {
		bot.emit("voiceChannelLeave", newMember, oldState.channel);
	}

	if (oldState.channel && newState.channel && oldState.channel.id !== newState.channel.id) {
		bot.emit("voiceChannelLeave", newMember, oldState.channel);
		bot.emit("voiceChannelJoin", newMember, newState.channel);
	}
};
