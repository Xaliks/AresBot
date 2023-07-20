module.exports = async (interaction) => {
	const [, type, userId, minecraftNickname, requestedRoleId] = interaction.customId.split(":");

	const member = await interaction.guild.members.fetch(userId).catch(() => null);
	if (type === "acceptRequest") {
		if (!member) {
			const deleteRequest = await bot.functions.waitForConfirm(
				(data) => interaction.reply(data),
				{ content: "Чела нет на сервере. Удалять заявку?", ephemeral: true },
				{ collectorTime: 30000, confirmText: "Удалить", cancelText: "Оставить" },
			);

			if (deleteRequest.type === "confirm") interaction.message.delete();

			return;
		}

		// Меняем ник участника, чтобы он сохранился после изменения ника у юзера
		await bot.functions.updateRole(member, minecraftNickname, requestedRoleId);

		await interaction.reply({
			content: `Я выдал ему роль <@&${requestedRoleId}> и поставил ник на **${minecraftNickname}**. Удаляю заявку`,
			ephemeral: true,
		});
	} else {
		await interaction.reply({ content: "​​Удаляю заявку", ephemeral: true });

		await member?.setNickname(null);
	}

	return interaction.message.delete();
};
