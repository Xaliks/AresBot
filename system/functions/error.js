const Embed = require("../structures/Embed");

module.exports = (interaction, text, { command, messageOptions = {}, embedOptions = {} } = {}) => {
	if (command) {
		bot.timestamps.delete(
			`${command.help.topCommandName ? `${command.help.topCommandName}-` : ""}${command.help.name}_${
				interaction.user.id
			}`,
		);
	}

	return interaction[interaction.deferred ? "editReply" : "reply"]({
		...messageOptions,
		embeds: [new Embed(embedOptions).setTitle("❌ Ошибка").setDescription(text)],
	});
};
