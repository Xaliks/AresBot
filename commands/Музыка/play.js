const { SlashCommandBuilder, SlashCommandStringOption } = require("discord.js");
const { LoadType } = require("../../system/structures/MusicManager");

const availableSearchServices = ["ytsearch"];

module.exports.run = async (interaction) => {
	await interaction.deferReply();

	const query = interaction.options.getString("запрос");

	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", { command: this });
	}
	if (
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

	// eslint-disable-next-line prefer-const
	let [searchService, ...search] = query.split(":");
	if (!search?.length || !availableSearchServices.includes(searchService)) {
		search.unshift(searchService);
		searchService = "ytsearch";
	}

	const result = await node.rest.resolve(`${searchService}:${search.join(":")}`);
	if (!result?.data.length) {
		return bot.functions.error(interaction, "По вашему запросу ничего не найдено!", { command: this });
	}

	if (result.loadType === LoadType.SEARCH) {
		const player = await bot.musicManager.joinVoiceChannel({
			guildId: interaction.guildId,
			shardId: interaction.guild.shardId,
			channelId: interaction.member.voice.channelId,
			deaf: true,
			mute: false,
		});

		const [track] = result.data;

		player.playTrack({
			track,
			options: { filters: { volume: 0.2 } },
			requestedBy: interaction.user,
			textChannel: interaction.channel,
		});

		return bot.functions.success(
			interaction,
			`Трек [\`${track.info.title}\`](<${track.info.uri}>) **[${bot.functions.humanizeTime(
				track.info.length,
				false,
			)}]** был добавлен в очередь!`,
		);
	}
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
