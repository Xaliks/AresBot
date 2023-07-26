const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = (player, track, exception) => {
	player.textChannel?.messages.delete(player.messageId).catch(_.noop);
	player.textChannel
		?.send({
			embeds: [new Embed().setErrorTitle().setDescription(`Что-то сломало плеер :(\n> ${exception.message}`)],
		})
		.catch(_.noop);

	player.destroyPlayer();
};
