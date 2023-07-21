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

	setErrorTitle() {
		return this.setTitle("titile" in this.data ? this.data.title : "Ошибка <:x_:1130232101065728090>");
	}

	setSuccessTitle() {
		return this.setTitle("titile" in this.data ? this.data.title : "Успешно <:check:1130232102831534121>");
	}
}

module.exports = Embed;
