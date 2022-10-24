const { ApplicationCommandOptionType, PermissionFlagsBits } = require("discord.js");

module.exports.run = async (interaction) => {
	const query = interaction.options.getString("название");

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
		!interaction.member.voice.channel
			.permissionsFor(interaction.guild.members.me)
			.has(PermissionFlagsBits.Connect) ||
		(interaction.member.voice.channel.userLimit &&
			interaction.member.voice.channel.userLimit <= interaction.member.voice.channel.members.size)
	) {
		return bot.functions.error(
			interaction,
			`Я не могу зайти в канал <#${interaction.member.voice.channelId}>!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	await interaction.deferReply({ ephemeral: true });

	const search = await bot.player.search(query, interaction.user);
	const [track] = search.tracks;

	const player = bot.player.create({
		guild: interaction.guild.id,
		voiceChannel: interaction.member.voice.channel.id,
		textChannel: interaction.channel.id,
	});

	player.connect();
	player.queue.add(track);

	interaction.editReply({
		content: `\` ➕ \` Трек **[${track.title}](<${track.uri}>)** добавлен в очередь!`,
	});

	if (
		!player.playing &&
		!player.paused &&
		(!player.queue.size || player.queue.totalSize === search.tracks.length)
	) {
		return player.play();
	}
};

module.exports.help = {
	topCommandName: "music",
	name: "play",
	description: "Играть трек",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "название",
			description: "Название трека",
			type: ApplicationCommandOptionType.String,
			required: true,
			maxLength: 100,
		},
	],

	category: "Музыка",
};
