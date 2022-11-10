const { ApplicationCommandOptionType, PermissionFlagsBits } = require("discord.js");

module.exports.run = async (interaction) => {
	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (interaction.guild.members.me.voice.channel) {
		if (interaction.guild.members.me.voice.channelId !== interaction.member.voice.channelId) {
			return bot.functions.error(
				interaction,
				"Я нахожусь в другом голосовом канале! Вы не можете пригласить меня к себе!",
				{
					command: this,
					messageOptions: { ephemeral: true },
				},
			);
		}

		if (interaction.guild.members.me.voice.channelId === interaction.member.voice.channelId) {
			return bot.functions.error(interaction, "Я уже нахожусь в вашем канале!", {
				command: this,
				messageOptions: { ephemeral: true },
			});
		}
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

	const player = bot.player.create({
		guild: interaction.guild.id,
		voiceChannel: interaction.member.voice.channel.id,
		textChannel: interaction.channel.id,
	});

	player.connect();

	return interaction.reply({ content: "` ➕ ` Я зашел к вам в канал!" });
};

module.exports.help = {
	topCommandName: "music",
	name: "connect",
	description: "Присоединиться к каналу",
	type: ApplicationCommandOptionType.Subcommand,

	cooldown: 5000, // 5 сек
	category: "Музыка",
};
