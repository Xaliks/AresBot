const Embed = require("../structures/Embed");

module.exports = (interaction, text, { messageOptions = {}, embedOptions = {} } = {}) => {
	return interaction[interaction.deferred ? "editReply" : "reply"]({
		...messageOptions,
		embeds: [new Embed(embedOptions).setTitle("✅ Успешно").setDescription(text)],
	});
};
