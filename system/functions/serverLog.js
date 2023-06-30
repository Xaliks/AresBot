const channels = {
	member: "996007518767685684",
	message: "996007605573005312",
	voiceState: "1006241649560649748",
	punishments: "1006241386753970298",
};

module.exports = (type, sendOptions) => {
	const channelId = channels[type];

	return bot.channels.fetch(channelId).then((channel) => channel.send(sendOptions));
};

const { WebhookClient } = require("discord.js");
const guildWebhook = new WebhookClient({ url: process.env.GuildLogWebhook });
const serverWebhook = new WebhookClient({ url: process.env.ServerLogWebhook });

module.exports = (type, sendOptions) => {
	if (["orders"].includes(type)) {
		return serverWebhook.send({ threadId: bot.config.logThreads[type], allowedMentions: { parse: [] }, ...sendOptions });
	}

	return guildWebhook.send({ threadId: bot.config.logThreads[type], allowedMentions: { parse: [] }, ...sendOptions });
};
