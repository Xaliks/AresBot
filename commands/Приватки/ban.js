const { SlashCommandSubcommandBuilder, SlashCommandUserOption, SlashCommandIntegerOption } = require("discord.js");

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
		where: { id: interaction.member.voice.channelId },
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

	const member = interaction.options.getMember("участник");
	let ban = interaction.options.getInteger("запрет");
	ban = ban ? ban === 1 : null;
	let canView = interaction.options.getInteger("видимость");
	canView = canView ? canView === 1 : null;

	if (!member) {
		return bot.functions.error(interaction, "Этого пользователя нет на сервере!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}
	if (member.id === interaction.user.id) {
		return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	if (interaction.member.voice.channelId === member.voice.channelId) {
		member.voice.disconnect();
	}

	return interaction.member.voice.channel.permissionOverwrites
		.edit(member.id, {
			Connect: !ban,
			SendMessages: !ban,
			ViewChannel: !canView,
		})
		.then(async (channel) => {
			bot.functions.success(interaction, `Права ${member} изменены!`, {
				messageOptions: { ephemeral: true },
			});

			await bot.database.voiceChannel.update({
				where: { id: interaction.member.voice.channelId },
				data: {
					perms: {
						set: channel.permissionOverwrites.cache.toJSON().map((data) => {
							return {
								...data,
								allow: BigInt(data.allow.bitfield),
								deny: BigInt(data.deny.bitfield),
							};
						}),
					},
				},
			});
		});
};

module.exports.command = new SlashCommandSubcommandBuilder()
	.setName("ban")
	.setDescription("Запретить/Разрешить участнику заходить в приватку.")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("участник").setDescription("Участник."))
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("запрет")
			.setDescription("Запретить участнику заходить в приватку?")
			.setChoices(
				...[
					{ name: "Запретить", value: 1 },
					{ name: "По умолчанию", value: 0 },
					{ name: "Разрешить", value: 2 },
				],
			),
	)
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(false)
			.setName("видимость")
			.setDescription("Скрыть приватку от участника?")
			.setChoices(
				...[
					{ name: "Скрыть", value: 1 },
					{ name: "По умолчанию", value: 0 },
					{ name: "Показать", value: 2 },
				],
			),
	);

module.exports.help = {
	topCommandName: "voice",
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Приватки",
	hideHelp: false,
};
