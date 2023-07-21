const Embed = require("../structures/Embed");

module.exports = async (message, text, { messageOptions = {}, embedOptions = {} } = {}) => {
	let replyFunction = "reply";
	if (message.deferred) replyFunction = "editReply";
	else if (message.replied) replyFunction = "followUp";

	try {
		await message[replyFunction]({
			...messageOptions,
			embeds: [new Embed({ description: text, ...embedOptions }).setSuccessTitle()],
		});

		return true;
	} catch {
		return false;
	}
};
