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

	const newName = interaction.options.getString("имя");

	if (newName === interaction.member.voice.channel.name) {
		return bot.functions.error(interaction, "Такое название уже стоит!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return interaction.member.voice.channel
		.edit({ name: newName })
		.catch((error) => {
			console.error(error);
		})
		.then(async (channel) => {
			if (!channel) {
				return bot.functions.error(interaction, "Ваше название содержит запрещённые слова!", {
					command: this,
					messageOptions: { ephemeral: true },
				});
			}

			bot.functions.success(interaction, `Вы переименовали приватку на \`${channel.name}\`!`, {
				messageOptions: { ephemeral: true },
			});

			await bot.database.voiceMember.upsert({
				where: { memberId: interaction.user.id },
				update: { name: channel.name },
				create: { memberId: interaction.user.id, name: channel.name },
			});
		});
};

module.exports.help = {
	topCommandName: "voice",
	name: "name",
	description: "Поменять имя приватки",
	type: ApplicationCommandOptionType.Subcommand,
	options: [
		{
			name: "имя",
			description: "Новое имя приватки",
			type: ApplicationCommandOptionType.String,
			required: true,
			maxLength: 25,
		},
	],

	cooldown: 300000,
	category: "Приватки",
};
