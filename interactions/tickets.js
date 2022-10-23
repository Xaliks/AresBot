const { ChannelType, ButtonBuilder, ButtonStyle } = require("discord.js");

module.exports = async (interaction) => {
	const [, type] = interaction.customId.split(":");

	if (type === "create") {
		if (bot.temp.has(`tickets_${interaction.values[0]}_${interaction.user.id}`)) {
			return interaction.reply({
				content: "Вы уже открыли тикет! Пожалуйста, дождитесь его закрытия",
				ephemeral: true,
			});
		}

		const thread = await interaction.channel.threads
			.create({
				name: `Тикет ${interaction.user.username}`,
				type: ChannelType.GuildPrivateThread,
				invitable: false,
			})
			.catch(() => {
				interaction.reply({
					content: "Тикеты временно не работают, т.к. у сервера нет 2 уровня буста.",
					ephemeral: true,
				});

				return null;
			});
		if (!thread) return;

		bot.temp.set(`tickets_${interaction.values[0]}_${interaction.user.id}`, thread.id);

		interaction.reply({ content: `Вы открыли тикет! ${thread}`, ephemeral: true });
		await thread.send({
			content: `<@&${process.env[`BOT_GUILD_ROLES_TICKETS_${interaction.values[0].toUpperCase()}`]}>
> ${interaction.member}, опишите тему обращения`,
			components: [
				{
					type: 1,
					components: [
						new ButtonBuilder()
							.setCustomId("tickets:close")
							.setLabel("Закрыть тикет")
							.setStyle(ButtonStyle.Danger),
					],
				},
			],
		});
	}

	if (type === "close") {
		const creator = bot.temp.findKey((value) => value === interaction.channelId);

		if (
			![
				process.env.BOT_GUILD_ROLES_TICKETS_MINECRAFT,
				process.env.BOT_GUILD_ROLES_TICKETS_DISCORD,
			].some((id) => interaction.member._roles.includes(id))
		) {
			return interaction.reply({ content: "Вы не можете закрыть тикет!", ephemeral: true });
		}

		if (creator) bot.temp.delete(creator);
		return interaction.guild.channels.delete(interaction.channelId);
	}
};
