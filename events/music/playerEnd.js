const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = (player, track) => {
	player.playerMessage
		?.edit({
			embeds: [
				new Embed()
					.setAuthor({ name: track.info.artists.join(", ") })
					.setTitle(track.info.title)
					.setURL(track.info.uri)
					.setThumbnail(track.info.artworkUrl || null)
					.setDescription("Трек прослушан.")
					.setFooter({ iconURL: track.requestedBy.displayAvatarURL(), text: `Запросил: ${track.requestedBy.username}` }),
			],
			components: [],
		})
		.catch(_.noop);
};
