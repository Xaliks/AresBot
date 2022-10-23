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

	const newLimit = interaction.options.getInteger("лимит");

	if (newLimit === interaction.member.voice.channel.userLimit) {
		return bot.functions.error(interaction, "Такое лимит уже стоит!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return interaction.member.voice.channel
		.edit({ userLimit: newLimit })
		.catch((error) => {
			console.error(error);
		})
		.then(async (channel) => {
			bot.functions.success(
				interaction,
				`Вы изменили лимит пользователей в приватке на \`${channel.userLimit}\`!`,
				{
					messageOptions: { ephemeral: true },
				},
			);

			await bot.database.voiceMember.upsert({
				where: { memberId: interaction.user.id },
				update: { userLimit: newLimit },
				create: { memberId: interaction.user.id, name: channel.name, userLimit: newLimit },
			});
		});
};

module.exports.help = {
	topCommandName: "voice",
	name: "limit",
	description: "Поменять имя приватки",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "лимит",
			description: "Новый лимит пользователей в приватке.",
			type: ApplicationCommandOptionType.Integer,
			required: true,
			minValue: 0,
			maxValue: 99,
		},
	],

	cooldown: 10000,
	category: "Приватки",
};
