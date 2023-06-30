class Logger {
	color(code) {
		return function (text) {
			return `\u001B[${code[0]}m${text}\u001B[${code[1]}m`;
		};
	}

	log(category, ...message) {
		console.log(`[${this.color([36, 39])(category)}]`, ...message);
	}

	error(category, ...message) {
		console.log(`[${this.color([31, 39])(category)}]`, ...message);
	}

	success(category, ...message) {
		console.log(`[${this.color([32, 39])(category)}]`, ...message);
	}

	warning(category, ...message) {
		console.log(`[${this.color([33, 39])(category)}]`, ...message);
	}

	devLog(category, ...message) {
		if (bot.config.DevLogs) console.log(`[${this.color([35, 39])(category)}]`, ...message);
	}
}

module.exports = new Logger();
