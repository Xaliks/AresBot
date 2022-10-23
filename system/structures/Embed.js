const { EmbedBuilder, resolveColor } = require("discord.js");

class Embed extends EmbedBuilder {
	constructor(data = {}) {
		super(data);

		this.data.color = resolveColor("color" in data ? data.color : "2f3136");
		this.data.timestamp = new Date("timestamp" in data ? data.timestamp : Date.now()).toISOString();
	}

	setColor(color) {
		return super.setColor(resolveColor(color || "2f3136"));
	}

	addField(name, value, inline = true) {
		if (typeof name === "object") return super.addFields([name]);

		return super.addFields([{ name, value, inline }]);
	}
}

module.exports = Embed;
