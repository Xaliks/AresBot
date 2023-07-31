const { escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Paginator = require("../system/structures/Paginator");
const Embed = require("../system/structures/Embed");
const { RepeatMode } = require("../system/structures/MusicManager");

module.exports = async (interaction) => {
	const [, interactionId] = interaction.customId.split(":");

	const player = bot.musicManager.players.get(interaction.guild.id);
	const track = player?.queue.currentTrack;
	if (!track) return bot.functions.error(interaction, "Сейчас ничего не играет!");

	if (interactionId === "lyrics") {
		const lyricsData = track.lyrics;
		const source = {
			genius: {
				name: "Genius",
				icon: "https://i.xaliks.dev/rTQoD2Jj.png",
			},
			yandexMusic: {
				name: "Яндекс Музыка",
				icon: "https://i.xaliks.dev/0aQpg1oQ.png",
			},
		}[lyricsData.sourceName];
		const lyrics = _.chunk(lyricsData.lyrics.split("\n"), 25).map((chunk) => chunk.join("\n"));

		const embed = new Embed()
			.setAuthor({
				name: lyricsData.artist?.name || track.artists.map((artist) => artist.name).join(", "),
				iconURL: lyricsData.artist?.image || track.artists.find((artist) => artist.image) || null,
				url: lyricsData.artist?.url || track.artists[0].url,
			})
			.setThumbnail(lyricsData.image || track.image)
			.setTitle(escapeMarkdown(lyricsData.title || track.title))
			.setURL(lyricsData.url || track.url)
			.setDescription(escapeMarkdown(lyrics[0]))
			.setFooter({ text: source.name, iconURL: source.icon })
			.setTimestamp(null);

		if (lyrics.length === 1) {
			return interaction.reply({
				ephemeral: true,
				embeds: [embed],
			});
		}

		const paginator = new Paginator({
			sendOptions: { ephemeral: true, embeds: [embed] },

			pageSwitchFunction: async (page) => {
				embed.setDescription(escapeMarkdown(lyrics.at(page - 1)));

				return { embeds: [embed] };
			},
			messageSendFunction: (sendOptions) => interaction.reply(sendOptions),

			disableButtons: true,
			totalPages: lyrics.length,
			restrictToId: interaction.user.id,
		});

		return paginator.start();
	}

	if (interactionId === "queue") {
		const queue = _.chunk(
			player.queue.map((track, index) => {
				let text = `[\`${track.title.replace(/`/g, "'")}\`](<${track.url}>) [${
					track.isStream ? "Эфир" : bot.functions.humanizeTime(track.length, false)
				}] — ${track.requestedBy}`;
				if (index + 1 === player.queue.position) text = `<:trackPlay:1132326577934438572> **${text}**`;
				else text = `${index + 1}. ${text}`;

				return text;
			}),
			15,
		);

		const embed = new Embed()
			.setThumbnail(interaction.guild.iconURL({ size: 4096 }))
			.setTitle(`Очередь треков ${escapeMarkdown(interaction.guild.name)}`)
			.setDescription(queue[0].join("\n"))
			.setFooter({
				text: `Всего ${bot.functions.plural(player.queue.size, [
					"трек",
					"трека",
					"треков",
				])} длительностью ${bot.functions.humanizeTime(
					player.queue.filter((track) => !track.isStream).reduce((length, track) => length + track.length, 0),
					false,
				)}`,
			})
			.setTimestamp(null);

		if (queue.length === 1) {
			return interaction.reply({
				ephemeral: true,
				embeds: [embed],
			});
		}

		const paginator = new Paginator({
			sendOptions: { ephemeral: true, embeds: [embed] },

			pageSwitchFunction: async (page) => {
				embed.setDescription(queue.at(page - 1).join("\n"));

				return { embeds: [embed] };
			},
			messageSendFunction: (sendOptions) => interaction.reply(sendOptions),

			disableButtons: true,
			totalPages: queue.length,
			restrictToId: interaction.user.id,
			collectTime: 15 * 60_000,
		});

		return paginator.start();
	}

	if (interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале с ботом!");
	}

	if (interactionId === "pause") {
		player.pauseTrack();

		return interaction.deferUpdate();
	}

	if (["previous", "next"].includes(interactionId)) {
		const playTrackOptions = {
			addToQueue: false,
			force: true,
		};

		if (interactionId === "previous") {
			if (!player.queue.previousTracks.length) return bot.functions.error(interaction, "Список предыдущих треков пуст!");

			[playTrackOptions.track] = player.queue.previousTracks;
			playTrackOptions.queuePosition = player.queue.position - 1;
		}
		if (interactionId === "next") {
			[playTrackOptions.track] = player.queue.nextTracks;
			playTrackOptions.queuePosition = player.queue.position === player.queue.size ? 1 : player.queue.position + 1;
		}

		player.playTrack(playTrackOptions);
		interaction.message.delete().catch(_.noop);

		return interaction.deferUpdate();
	}

	if (interactionId === "stop") {
		interaction.message.delete();
		player.textChannel.send({
			embeds: [
				new Embed().setSuccessTitle().setDescription(`Воспроизведение остановлено участником ${interaction.user}.`),
			],
		});

		player.destroyPlayer();

		return interaction.deferUpdate();
	}

	if (interactionId === "volumeDown") {
		const levels = {
			25: 0,
			50: 25,
			75: 50,
			100: 75,
			125: 100,
			150: 125,
			200: 150,
			250: 200,
		};

		await player.setVolume(levels[player.volume]);

		return interaction.deferUpdate();
	}

	if (interactionId === "volumeUp") {
		const levels = {
			0: 25,
			25: 50,
			50: 75,
			75: 100,
			100: 125,
			125: 150,
			150: 200,
			200: 250,
		};

		await player.setVolume(levels[player.volume]);

		return interaction.deferUpdate();
	}

	if (interactionId === "shuffle") {
		player.queue.shuffle();

		player.emit("update", track);

		return interaction.deferUpdate();
	}

	if (interactionId === "repeat") {
		player.setRepeat([RepeatMode.queue, RepeatMode.off, RepeatMode.track].at(player.repeat - 1));

		return interaction.deferUpdate();
	}
};
