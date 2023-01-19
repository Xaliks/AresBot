const { ChannelType, ButtonBuilder, ButtonStyle } = require("discord.js");

module.exports = async (interaction) => {
	const [, type] = interaction.customId.split(":");

	if (type === "create") {
		if (bot.temp.has(`tickets_${interaction.user.id}`)) {
			return interaction.reply({
				content: "Вы уже открыли тикет! Пожалуйста, дождитесь его закрытия",
				ephemeral: true,
			});
		}

		const thread = await interaction.channel.threads.create({
			name: `Тикет ${interaction.user.username}`,
			type: ChannelType.PrivateThread,
			invitable: false,
		});

		bot.temp.set(`tickets_${interaction.user.id}`, thread.id);

		await interaction.reply({ content: `Вы открыли тикет! ${thread}`, ephemeral: true });
		await thread.send({
			content: `<@522067199867879426>
> ${interaction.member}, опишите тему обращения`,
			components: [
				{
					type: 1,
					components: [
						new ButtonBuilder().setCustomId("tickets:close").setLabel("Закрыть тикет").setStyle(ButtonStyle.Danger),
					],
				},
			],
		});
	}

	if (type === "close") {
		const creator = bot.temp.findKey((value) => value === interaction.channelId);

		if (interaction.user.id !== "522067199867879426") {
			return interaction.reply({ content: "Вы не можете закрыть тикет!", ephemeral: true });
		}

		if (creator) bot.temp.delete(creator);
		return interaction.guild.channels.delete(interaction.channelId);
	}
};
