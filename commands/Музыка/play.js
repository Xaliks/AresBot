const { SlashCommandSubcommandBuilder, SlashCommandStringOption, PermissionFlagsBits } = require("discord.js");

module.exports.run = async (interaction) => {
	await interaction.deferReply();

	const query = interaction.options.getString("запрос");

	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (
		interaction.guild.members.me.voice.channel &&
		interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId
	) {
		return bot.functions.error(
			interaction,
			`Я нахожусь в другом голосовом канале! Зайдите в <#${interaction.guild.members.me.voice.channelId}>!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}
	if (
		!interaction.member.voice.channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.Connect) ||
		(interaction.member.voice.channel.userLimit &&
			interaction.member.voice.channel.userLimit <= interaction.member.voice.channel.members.size)
	) {
		return bot.functions.error(interaction, `Я не могу зайти в канал <#${interaction.member.voice.channelId}>!`, {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const player = bot.player.create({
		guild: interaction.guild.id,
		voiceChannel: interaction.member.voice.channel.id,
		textChannel: interaction.channel.id,
	});

	player.connect();

	const search = await bot.player.search(query, interaction.user);
	if (search.loadType === "NO_MATCHES") {
		return interaction.editReply({
			content: "` ❔ ` Ничего не удалось найти!",
		});
	}

	if (search.loadType === "PLAYLIST_LOADED") {
		for (const track of search.tracks) {
			player.queue.add(track);
		}

		interaction.editReply({
			content: `\` ➕ \` Плейлист **${search.playlist.name}** успешно загружен!
> Добавлено **\` ${search.tracks.length} \`** треков. Длительность плейлиста: **${humanizeTime(
				search.playlist.duration,
			)}**`,
		});
	} else {
		const [track] = search.tracks;
		player.queue.add(track);

		interaction.editReply({
			content: `\` ➕ \` Трек **[${track.title}](<${track.uri}>)** добавлен в очередь!`,
		});
	}

	if (!player.playing && !player.paused && (!player.queue.size || player.queue.totalSize === search.tracks.length)) {
		return player.play();
	}
};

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

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("play")
	.setDescription("Играть трек.")
	.addStringOption(
		new SlashCommandStringOption().setRequired(true).setName("запрос").setDescription("Поиск трека").setMaxLength(25),
	);

module.exports.help = {
	topCommandName: "music",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 2_000,
	category: "Музыка",
	hideHelp: false,
};
