const { PermissionFlagsBits } = require("discord.js");

module.exports = async (message) => {
	if (["1023142950059921428", "958283062083461131"].includes(message.channel.id)) {
		if (
			message.channel.permissionsFor(message.author.id).has(PermissionFlagsBits.Administrator) ||
			message.channel.permissionsFor(message.author.id).has(PermissionFlagsBits.ManageGuild) ||
			message.author.bot
		) {
			return;
		}

		message.delete();
	}

	if (message.author.id === "700242512660398134" && message.content.startsWith("EVAL")) {
		try {
			const evaled = await eval(message.content.slice(5));

			message.channel.send({
				content: `\`\`\`js\n${require("node:util").inspect(evaled, {
					depth: 0,
					maxArrayLength: null,
				})}\`\`\``,
			});
		} catch (err) {
			message.channel.send({
				content: `\`\`\`bash\n${err.stack}\`\`\``,
			});
		}
	}
};
