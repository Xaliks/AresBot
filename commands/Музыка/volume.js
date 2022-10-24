const { ApplicationCommandOptionType } = require("discord.js");

module.exports.run = async (interaction) => {
	const volume = interaction.options.getInteger("громкость");
	const player = bot.player.players.get(interaction.guild.id);

	if (!player) {
		return bot.functions.error(interaction, "Сейчас ничего не играет!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (!interaction.member.voice.channel) {
		return bot.functions.error(interaction, "Вы должны находиться в голосовом канале!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (player.voiceChannel !== interaction.member.voice.channelId) {
		return bot.functions.error(
			interaction,
			`Я нахожусь в другом голосовом канале! Зайдите в <#${interaction.guild.members.me.voice.channelId}>!`,
			{
				command: this,
				messageOptions: { ephemeral: true },
			},
		);
	}

	interaction.reply({
		content: `\` 🔉 \` Громкость воспроизведения изменена!
> **${player.volume}%** => **${volume}%**`,
	});

	player.setVolume(volume);

	return player.manager.emit("nodeRaw", {
		op: "playerUpdate",
		state: { connected: player.state === "CONNECTED", position: player.position, time: Date.now() },
		guildId: interaction.guild.id,
	});
};

module.exports.help = {
	topCommandName: "music",
	name: "volume",
	description: "Изменить громкость трека",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "громкость",
			description: "Новая громкость трека",
			type: ApplicationCommandOptionType.Integer,
			minValue: 0,
			maxValue: 250,
			required: true,
		},
	],

	category: "Музыка",
};
