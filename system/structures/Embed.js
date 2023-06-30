const { EmbedBuilder, resolveColor } = require("discord.js");

const defaultColor = "2b2d31";

class Embed extends EmbedBuilder {
	constructor(data = {}) {
		super(data);

		this.data.color = resolveColor("color" in data ? data.color : defaultColor);
		this.data.timestamp = new Date("timestamp" in data ? data.timestamp : Date.now()).toISOString();
	}

	setColor(color) {
		return super.setColor(resolveColor(color || defaultColor));
	}
}

module.exports = Embed;
