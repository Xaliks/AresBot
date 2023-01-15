const { SlashCommandSubcommandBuilder, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");
const Paginator = require("../../system/structures/Paginator");
const emojis = require("../../data/emojis.json");

module.exports.run = async (interaction) => {
	const player = bot.player.get(interaction.guild.id);

	if (!player) {
		return bot.functions.error(interaction, "Сейчас ничего не играет!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	let duration;
	if (player.queue.current.isStream) duration = "Прямой эфир";
	else {
		duration = Array.from(player.queue)
			.filter((track) => !track.isStream)
			.map((track) => track.duration);

		if (!duration.length) duration = 0;
		else duration = duration.reduce((duration1, duration2) => duration1 + duration2);

		duration = humanizeTime(duration + player.queue.current.duration);
	}

	const emojis = [];
	if (player.queueRepeat) emojis.push("🔁");
	const embed = new Embed().setTitle(`${emojis.join(" ")} Очередь воспроизведения`).setFooter({
		text: `Всего треков: ${(player.queue.length || 0) + 1}
Длительность: ${duration}`,
	});

	const pages = _.chunk(player.queue, 10);

	updateEmbed(pages?.[0] || [], embed, 1, player);

	const paginator = new Paginator({
		sendOptions: {
			content: `Страница: \`1 / ${pages.length || 1}\``,
			embeds: [embed],
		},

		pageSwitchFunction: async (page) => {
			updateEmbed(pages.at(page - 1), embed, page, player);

			return { content: `Страница: \`${page} / ${pages.length}\``, embeds: [embed] };
		},
		messageSendFunction: (sendOptions) => interaction.reply(sendOptions),
		messageEditFunction: (editOptions) => interaction.editReply(editOptions),

		totalPages: pages.length,
		restrictToId: interaction.user.id,
		collectTime: 60_000,
		startPage: 1,
	});

	return paginator.start();
};

function updateEmbed(page, embed, currentPage, player) {
	embed.data.description = `> Сейчас играет: ${
		player.queue.current.isStream ? emojis.status_streaming : `**\` ${humanizeTime(player.queue.current.duration)} \`**`
	} **[${player.queue.current.title}](${player.queue.current.uri})** — ${escapeMarkdown(
		player.queue.current.requester.username,
	)}\n`;

	for (let i = 0; i < page.length; ++i) {
		embed.data.description += "\n";

		const place = Number(`${currentPage - 1}${i}`) + 1;
		const track = page[i];

		embed.data.description += `${place}. ${
			track.isStream ? emojis.status_streaming : `**\` ${humanizeTime(track.duration)} \`**`
		} **[${track.title}](${track.uri})** — ${escapeMarkdown(track.requester.username)}`;
	}
}

function humanizeTime(ms) {
	const temp = [];
	const seconds = Math.floor((ms / 1000) % 60);
	const minutes = Math.floor((ms / 1000 / 60) % 60);
	const hours = Math.floor(ms / 1000 / 60 / 60);

	if (hours > 0) temp.push(hours.toString().length === 1 ? `0${hours}` : hours);
	temp.push(minutes.toString().length === 1 ? `0${minutes}` : minutes);
	temp.push(seconds.toString().length === 1 ? `0${seconds}` : seconds);

	return temp.join(":");
}

module.exports.command = new SlashCommandSubcommandBuilder().setName("queue").setDescription("Очередь воспроизведения.");

module.exports.help = {
	topCommandName: "music",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 2_000,
	category: "Музыка",
	hideHelp: false,
};
