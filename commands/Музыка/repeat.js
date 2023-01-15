const { SlashCommandSubcommandBuilder, SlashCommandIntegerOption } = require("discord.js");

module.exports.run = async (interaction) => {
	const mode = interaction.options.getInteger("режим");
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

	if (mode === 0) {
		player.setQueueRepeat(false);
		player.setTrackRepeat(false);

		return interaction.reply({ content: "` 🔁 ` Режим повтора был успешно отключен!" });
	}
	if (mode === 1) {
		player.setQueueRepeat(true);

		return interaction.reply({
			content: "` 🔁 ` Установлен режим воспроизведения: **Повтор очереди воспроизведения**!",
		});
	}
	if (mode === 2) {
		player.setTrackRepeat(true);
		interaction.reply({
			content: "` 🔂 ` Установлен режим воспроизведения: **Повтор текущей композиции**!",
		});
	}

	return player.manager.emit("nodeRaw", {
		op: "playerUpdate",
		state: { connected: player.state === "CONNECTED", position: player.position, time: Date.now() },
		guildId: interaction.guild.id,
	});
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("repeat")
	.setDescription("Установить режим повтора трека/очереди.")
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("режим")
			.setDescription("Режим повтора воспроизведения.")
			.setChoices(
				...[
					{ name: "Отключить режим повтора", value: 0 },
					{ name: "Повтор очереди воспроизведения", value: 1 },
					{ name: "Повтор текущей композиции", value: 2 },
				],
			),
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
