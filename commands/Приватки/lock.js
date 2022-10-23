const { ApplicationCommandOptionType } = require("discord.js");

module.exports.run = async (interaction) => {
	if (
		interaction.member.voice.channel?.parentId !== process.env.BOT_GUILD_VOICEROOM_CATEGORY ||
		interaction.member.voice.channelId === process.env.BOT_GUILD_VOICEROOM_CHANNEL
	) {
		return bot.functions.error(interaction, "Вы должны находиться в приватке!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const VoiceChannel = await bot.database.voiceChannel.findFirst({
		where: { channelId: interaction.member.voice.channelId },
	});
	if (!VoiceChannel) {
		return bot.functions.error(interaction, "Вы должны находиться в приватке!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (VoiceChannel.ownerId !== interaction.user.id) {
		return bot.functions.error(interaction, "Вы не владелец приватки!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const lock = interaction.options.getString("заблокировать") === "true";
	const canSee = interaction.options.getString("видимость")
		? interaction.options.getString("видимость") === "true"
		: null;

	const edit = {
		SendMessages: !lock,
		Connect: !lock,
	};
	if (canSee !== null) edit.ViewChannel = canSee;

	return interaction.member.voice.channel.permissionOverwrites
		.edit(interaction.guild.id, edit)
		.then(() => {
			bot.functions.success(
				interaction,
				`> Приватка **${lock ? "заблокирована" : "разблокирована"}**!
> Участники **${canSee ? "" : "не"} могут** видеть приватку!`,
				{
					messageOptions: { ephemeral: true },
				},
			);
		});
};

module.exports.help = {
	topCommandName: "voice",
	name: "lock",
	description: "Заблокировать приватку.",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "заблокировать",
			description: "Заблокировать приватку?",
			type: ApplicationCommandOptionType.String,
			choices: [
				{ name: "Да", value: "true" },
				{ name: "Нет", value: "false" },
			],
			required: true,
		},
		{
			name: "видимость",
			description: "Участники смогут видеть приватку?",
			type: ApplicationCommandOptionType.String,
			choices: [
				{ name: "Да", value: "true" },
				{ name: "Нет", value: "false" },
			],
			required: false,
		},
	],

	cooldown: 30000,
	category: "Приватки",
};
