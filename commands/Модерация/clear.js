const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	PermissionFlagsBits,
} = require("discord.js");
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
		content: `${interaction.user},\n> ${emojis.mark_success} Было успешно удалено \`${
			clearCount - 1
		}\` сообщений!`,
	});
};

module.exports.help = {
	name: "clear",
	description: "Очистить сообщения в текущем канале",
	type: ApplicationCommandType.ChatInput,
		options: [
		{
			name: "сообщения",
			description: "Количество сообщений для удаления",
			type: ApplicationCommandOptionType.Integer,
			minValue: 2,
			maxValue: 500,
			required: true,
		},
	],
	defaultMemberPermissions: [PermissionFlagsBits.ManageMessages],

	category: "Модерация",
	hideHelp: true,
};
