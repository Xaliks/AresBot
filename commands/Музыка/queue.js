const { ApplicationCommandOptionType, escapeMarkdown } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const Paginator = require("../../system/structures/Paginator");

module.exports.run = async (interaction) => {
	const player = bot.player.players.get(interaction.guild.id);

	if (!player) {
		return bot.functions.error(interaction, "Сейчас ничего не играет!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const pages = bot.functions.chunk(player.queue, 10);
	const embed = new Embed().setTitle("Очередь воспроизведения");

	if (!pages.length) {
		return interaction.reply({
			embeds: [
				embed.setDescription(
					`> Сейчас играет: **[${player.queue.current.title}](${
						player.queue.current.uri
					})** — ${escapeMarkdown(player.queue.current.requester.username)}`,
				),
			],
		});
	}

	updateEmbed(pages[0], embed, 1, player);

	const paginator = new Paginator({
		sendOptions: {
			content: `Страница: \`1 / ${pages.length}\``,
			embeds: [embed],
		},

		pageSwitchFunction: async (page, interaction) => {
			updateEmbed(pages.at(page - 1), embed, page, player);

			return { content: `Страница: \`${page} / ${pages.length}\``, embeds: [embed] };
		},
		messageSendFunction: (sendOptions) => interaction.reply(sendOptions),
		messageEditFunction: (editOptions, message) => interaction.update(editOptions),

		totalPages: pages.length,
		restrictToId: interaction.user.id,
		collectTime: 60000,
		startPage: 1,
	});

	return paginator.start();
};

function updateEmbed(page, embed, currentPage, player) {
	embed.data.description = `> Сейчас играет: **[${player.queue.current.title}](${
		player.queue.current.uri
	})** — ${escapeMarkdown(player.queue.current.requester.username)}\n`;

	for (let i = 0; i < page.length; ++i) {
		embed.data.description += "\n";

		const track = page[i];
		const place = Number(`${currentPage - 1}${i}`) + 1;

		// **` 9  `**
		if (`${place}`.length === 1) embed.data.description += `**\` ${place}  \`** `;
		else embed.data.description += `**\` ${place} \`** `;

		embed.data.description += `**[${track.title}](${track.uri})** — ${escapeMarkdown(
			track.requester.username,
		)}`;
	}
}

module.exports.help = {
	topCommandName: "music",
	name: "queue",
	description: "Очередь воспроизведения",
	type: ApplicationCommandOptionType.Subcommand,

	category: "Музыка",
};
