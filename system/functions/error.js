const Embed = require("../structures/Embed");

module.exports = async (message, text, { command, messageOptions = {}, embedOptions = {} } = {}) => {
	if (command) {
		bot.timestamps.delete(
			`${command.help.topCommandName ? `${command.help.topCommandName}-` : ""}${command.help.name}_${message.member.id}`,
		);
	}

	let replyFunction = "reply";
	if (message.deferred || message.replied) replyFunction = "followUp";

	try {
		await message[replyFunction]({
			ephemeral: true,
			...messageOptions,
			embeds: [new Embed({ description: text, ...embedOptions }).setErrorTitle()],
		});

		return true;
	} catch {
		return false;
	}
};
