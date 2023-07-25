const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = (player, track, exception) => {
	player.playerMessage
		?.edit({
			embeds: [
				new Embed(player.playerMessage.embeds[0].data)
					.setFields()
					.setDescription("Что-то сломало плеер :( Трек остановлен."),
			],
			components: [],
		})
		.catch(_.noop);

	player.textChannel
		?.send({
			embeds: [new Embed().setErrorTitle().setDescription(`Что-то сломало плеер :(\n> ${exception.message}`)],
		})
		.catch(_.noop);

	player.destroyPlayer();
};
