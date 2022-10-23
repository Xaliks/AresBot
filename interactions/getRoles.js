module.exports = async (interaction) => {
	const [, type] = interaction.customId.split(":");

	if (type === "discordYoutube") {
		if (interaction.member._roles.includes(process.env.BOT_GUILD_ROLE_YOUTUBE)) {
			await interaction.member.roles.remove(process.env.BOT_GUILD_ROLE_YOUTUBE);

			return interaction.reply({
				content: "Вы больше не получите оповещения о новых видео!",
				ephemeral: true,
			});
		}

		await interaction.member.roles.add(process.env.BOT_GUILD_ROLE_YOUTUBE);
		return interaction.reply({
			content: "Теперь вам будут приходить оповещения о новых видео!",
			ephemeral: true,
		});
	}

	if (type === "discordNews") {
		if (interaction.member._roles.includes(process.env.BOT_GUILD_ROLE_NEWS)) {
			await interaction.member.roles.remove(process.env.BOT_GUILD_ROLE_NEWS);

			return interaction.reply({
				content: "Вы больше не получите оповещения об обновлениях!",
				ephemeral: true,
			});
		}

		await interaction.member.roles.add(process.env.BOT_GUILD_ROLE_NEWS);
		return interaction.reply({
			content: "Теперь вам будут приходить оповещения об обновлениях!",
			ephemeral: true,
		});
	}
};
