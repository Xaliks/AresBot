const { SlashCommandBuilder, SlashCommandStringOption } = require("discord.js");
const { LoadType } = require("../../system/structures/MusicManager");
const _ = require("lodash");

module.exports.run = async (interaction) => {
	await interaction.deferReply();

	const query = interaction.options.getString("запрос");

	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", { command: this });
	}
	if (
		bot.musicManager.players.get(interaction.guild.id) &&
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

	const result = await node.rest.searchTrack(query);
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
			);
		} else {
			track.fetchLyrics();

			bot.functions.success(
				interaction,
				`Трек [\`${track.title.replace(/`/g, "'")}\`](<${track.url}>) **[${bot.functions.humanizeTime(
					track.length,
					false,
				)}]** был добавлен в очередь!`,
			);
		}
	} else {
		return bot.functions.error(interaction, "Плейлисты пока не поддерживаются :(");
	}

	return player.playTrack({
		track,
		queuePosition: 1,
		filters: { volume: 0.3 },
		textChannel: interaction.channel,
		requestedBy: interaction.user,
		fetchLyrics: false,
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("play")
	.setDescription("Играть трек.")
	.addStringOption(new SlashCommandStringOption().setRequired(true).setName("запрос").setDescription("Поиск трека"));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Музыка",
	hideHelp: false,
};
