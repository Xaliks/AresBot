const { SlashCommandBuilder, SlashCommandIntegerOption, PermissionFlagsBits } = require("discord.js");
const emojis = require("../../data/emojis.json");

module.exports.run = async (interaction) => {
	let clearSize = 0;
	const clearCount = interaction.options.getInteger("сообщения") + 1;

	await interaction.reply({
		content: `${emojis.loading} Началась очистка сообщений. Пожалуйста, подождите...`,
	});

	while (clearSize < clearCount) {
		let bulkClear = clearCount;
		if (clearCount > 100) bulkClear = 100;

		const messages = await interaction.channel.bulkDelete(bulkClear, true);

		clearSize += messages.size;
	}

	return interaction.channel.send({
		content: `${interaction.user},\n> ${emojis.mark_success} Было успешно удалено \`${clearCount - 1}\` сообщений!`,
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("clear")
	.setDescription("Очистить сообщения в текущем канале.")
	.addIntegerOption(
		new SlashCommandIntegerOption()
			.setRequired(true)
			.setName("сообщения")
			.setDescription("Количество сообщений для удаления.")
			.setMinValue(2)
			.setMaxValue(500),
	)
	.setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 2_000,
	category: "Модерация",
	hideHelp: true,
};
