const Embed = require("../structures/Embed");

module.exports = (message, text, { command, messageOptions = {}, embedOptions = {} } = {}) => {
	if (command) {
		bot.timestamps.delete(
			`${command.help.topCommandName ? `${command.help.topCommandName}-` : ""}${command.help.name}_${message.member.id}`,
		);
	}

	return message[message.deferred ? "editReply" : "reply"]({
		...messageOptions,
		embeds: [new Embed(embedOptions).setTitle("❌ Ошибка").setDescription(text)],
	}).catch(console.error);
};
