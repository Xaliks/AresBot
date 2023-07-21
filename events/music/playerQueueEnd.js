const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = (player) => {
	player.textChannel
		?.send({
			embeds: [new Embed().setSuccessTitle().setDescription("Очередь воспроизведения окончена. Выхожу из канала.")],
		})
		.catch(_.noop);

	player.destroyPlayer();
};
