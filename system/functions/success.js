const Embed = require("../structures/Embed");

module.exports = (message, text, { messageOptions = {}, embedOptions = {} } = {}) => {
	return message[message.deferred ? "editReply" : "reply"]({
		...messageOptions,
		embeds: [new Embed(embedOptions).setTitle("✅ Успешно").setDescription(text)],
	}).catch(console.error);
};
