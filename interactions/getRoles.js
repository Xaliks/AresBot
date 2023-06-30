module.exports = async (interaction) => {
	const [, type] = interaction.customId.split(":");

	if (type === "discordYoutube") {
		if (interaction.member._roles.includes(bot.config.RoleYoutube)) {
			await interaction.member.roles.remove(bot.config.RoleYoutube);

			return interaction.reply({
				content: "Вы больше не получите оповещения о новых видео!",
				ephemeral: true,
			});
		}

		await interaction.member.roles.add(bot.config.RoleYoutube);
		return interaction.reply({
			content: "Теперь вам будут приходить оповещения о новых видео!",
			ephemeral: true,
		});
	}

	if (type === "discordNews") {
		if (interaction.member._roles.includes(bot.config.RoleNews)) {
			await interaction.member.roles.remove(bot.config.RoleNews);

			return interaction.reply({
				content: "Вы больше не получите оповещения об обновлениях!",
				ephemeral: true,
			});
		}

		await interaction.member.roles.add(bot.config.RoleNews);
		return interaction.reply({
			content: "Теперь вам будут приходить оповещения об обновлениях!",
			ephemeral: true,
		});
	}
};
