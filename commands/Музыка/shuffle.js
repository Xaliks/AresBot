const { ApplicationCommandOptionType } = require("discord.js");

module.exports.run = async (interaction) => {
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

	player.queue.shuffle();

	return interaction.reply({
		content: "` 🔀 ` Очередь была перемешана!",
	});
};

module.exports.help = {
	topCommandName: "music",
	name: "shuffle",
	description: "Перемешать очередь",
	type: ApplicationCommandOptionType.Subcommand,

	category: "Музыка",
};
