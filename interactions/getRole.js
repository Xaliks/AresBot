module.exports = async (interaction) => {
	const [, type, userId, minecraftNickname, requestedRoleId] = interaction.customId.split(":");

	const member = await interaction.guild.members.fetch(userId, true).catch(() => null);
	if (!member) {
		const deleteRequest = await bot.functions.waitForConfirm(
			(data) => interaction.reply(data),
			{ content: "Чела нет на сервере. Удалять заявку?", ephemeral: true },
			{ collectorTime: 30000, confirmText: "Удалить", cancelText: "Оставить" },
		);

		if (deleteRequest === "confirm") interaction.message.delete();

		return;
	}

	if (type === "acceptRequest") {
		member._roles.splice(member._roles.indexOf("1002671325669761105"), 1, requestedRoleId);

		await member.edit({ nick: `​${minecraftNickname}`, roles: member._roles });

		await interaction.reply({
			content: `Я выдал ему роль <@&${requestedRoleId}> и поставил ник на **${minecraftNickname}**. Удаляю заявку`,
			ephemeral: true,
		});
	} else {
		await interaction.reply({ content: "​​Удаляю заявку", ephemeral: true });

		member._roles.splice(member._roles.indexOf("1002671325669761105"), 1);
		await member.edit({ nick: null, roles: member._roles });
	}

	return interaction.message.delete();
};
