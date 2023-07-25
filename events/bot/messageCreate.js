const { PermissionFlagsBits } = require("discord.js");

module.exports = async (message) => {
	if (["1023142950059921428"].includes(message.channel.id)) {
		if (
			message.channel.permissionsFor(message.author.id)?.has(PermissionFlagsBits.Administrator) ||
			message.channel.permissionsFor(message.author.id)?.has(PermissionFlagsBits.ManageGuild) ||
			message.author.bot
		) {
			return;
		}

		message.delete();
	}

	if (message.author.id === "700242512660398134" && message.content.startsWith("EVAL")) {
		try {
			const evaled = replaceSecrets(
				require("node:util").inspect(await eval(message.content.slice(4).trim()), { depth: 0, numericSeparator: true }),
			);

			if (evaled.length > 1980) {
				await message.channel.send({ files: [{ name: "result.js", attachment: Buffer.from(evaled) }] });
			} else await message.channel.send({ content: `\`\`\`js\n${evaled}\`\`\`` });
		} catch (err) {
			const error = replaceSecrets(err.stack);

			if (error.length > 1980) {
				await message.channel.send({
					files: [{ name: "result.bash", attachment: Buffer.from(error) }],
				});
			} else await message.channel.send({ content: `\`\`\`bash\n${error}\`\`\`` });
		}
	}
	if (message.author.id === "700242512660398134" && message.content === "RELOAD") {
		bot.emit("ready", bot, true);

		message.react("✅");
	}
};

function replaceSecrets(text) {
	["BotToken", "MongoDB", "DTFApiKey", "GeniusAccessToken", "SpotifyClientId", "SpotifyClientSecret"].forEach((secret) => {
		text = text.replaceAll(process.env[secret], secret);
	});

	return text;
}
