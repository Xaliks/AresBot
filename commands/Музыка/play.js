const { SlashCommandBuilder, SlashCommandStringOption } = require("discord.js");
const { LoadType, SearchServices } = require("../../system/structures/MusicManager");
const _ = require("lodash");

module.exports.run = async (interaction) => {
	await interaction.deferReply();

	const query = interaction.options.getString("запрос");
	const service = interaction.options.getString("сервис") || SearchServices.yandexMusic;

	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", { command: this });
	}
	if (
		bot.musicManager.players.has(interaction.guild.id) &&
		interaction.guild.members.me.voice.channelId &&
		interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId
	) {
		return bot.functions.error(
			interaction,
			`Я нахожусь в другом голосовом канале! Зайдите в <#${interaction.guild.members.me.voice.channelId}>!`,
			{
				command: this,
			},
		);
	}

	const node = bot.musicManager.idealNode;
	if (!node) {
		return bot.functions.error(interaction, "Сейчас нет доступных сервисов для проигрывания музыки!", { command: this });
	}

	const result = await node.rest.searchTrack(query, [service]);
	if (result.loadType === LoadType.EMPTY) {
		return bot.functions.error(interaction, "По вашему запросу ничего не найдено!", { command: this });
	}

	if (result.loadType === LoadType.ERROR) {
		return bot.functions.error(interaction, `Произошла ошибка при поиске трека!\n> ${result.data.message}`, {
			command: this,
		});
	}

	const player = await bot.musicManager.joinVoiceChannel({
		guildId: interaction.guildId,
		shardId: interaction.guild.shardId,
		channelId: interaction.member.voice.channelId,
		node,
		deaf: true,
		mute: false,
	});

	let track;

	if ([LoadType.SEARCH, LoadType.TRACK].includes(result.loadType)) {
		track = _.isArray(result.data) ? result.data[0] : result.data;

		if (track.isStream) {
			bot.functions.success(
				interaction,
				`Эфир [\`${track.title.replace(/`/g, "'")}\`](<${track.url}>) был добавлен в очередь!`,
				{ embedOptions: { thumbnail: { url: result.data.info.image } } },
			);
		} else {
			bot.functions.success(
				interaction,
				`Трек [\`${track.title.replace(/`/g, "'")}\`](<${track.url}>) **[${bot.functions.humanizeTime(
					track.length,
					false,
				)}]** был добавлен в очередь!`,
				{ embedOptions: { thumbnail: { url: result.data.info.image } } },
			);
		}
	} else {
		if (!result.data.tracks.length) {
			return bot.functions.error(
				interaction,
				`Плейлист [\`${result.data.info.name.replace(/`/g, "'") || "БЕЗ НАЗВАНИЯ"}\`](<${
					result.data.info.url
				}>) не содержит в себе треков!`,
			);
		}

		const tracks = result.data.tracks.map((track) => {
			track.requestedBy = interaction.user;
			player.queue.add(track);
			return track;
		});

		[track] = tracks;

		bot.functions.success(
			interaction,
			`Плейлист [\`${result.data.info.name.replace(/`/g, "'") || "БЕЗ НАЗВАНИЯ"}\`](<${result.data.info.url}>) с **${
				tracks.length
			}** ${bot.functions.plural(
				tracks.length,
				["треком", "треками", "треками"],
				false,
			)} общей длительностью **[${bot.functions.humanizeTime(
				tracks.filter((track) => !track.isStream).reduce((length, track) => track.length + length, 0),
				false,
			)}]** был добавлен в очередь!`,
			{ embedOptions: { thumbnail: { url: result.data.info.image } } },
		);
	}

	return player.playTrack({
		track,
		filters: { volume: 0.3 },
		textChannel: interaction.channel,
		requestedBy: interaction.user,
		addToQueue: result.loadType !== LoadType.PLAYLIST,
		fetchLyrics: true,
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("play")
	.setDescription("Играть трек.")
	.addStringOption(new SlashCommandStringOption().setRequired(true).setName("запрос").setDescription("Поиск трека."))
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(false)
			.setName("сервис")
			.setDescription("Сервис для поиска трека")
			.setChoices(
				{ name: "Yandex Music", name_localizations: { ru: "Яндекс Музыка" }, value: SearchServices.yandexMusic },
				{ name: "Spotify", value: SearchServices.spotify },
				{ name: "Youtube", value: SearchServices.youtube },
				// { name: "SoundCloud", value: SearchServices.soundCloud },
			),
	);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Музыка",
	hideHelp: false,
};
