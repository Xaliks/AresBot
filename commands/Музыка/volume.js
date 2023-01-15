const { SlashCommandSubcommandBuilder, SlashCommandIntegerOption } = require("discord.js");

module.exports.run = async (interaction) => {
	const volume = interaction.options.getInteger("громкость");
	const player = bot.player.get(interaction.guild.id);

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

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("volume")
	.setDescription("Изменить громкость трека.")
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("громкость")
			.setDescription("Новая громкость трека.")
			.setMinValue(0)
			.setMaxValue(250),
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
