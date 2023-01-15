const { ButtonBuilder, ButtonStyle } = require("discord.js");
const error = require("./error");

module.exports = (
	sendFunction,
	sendOptions,
	{ collectorTime = 10000, restrictToId, confirmText = "Подтвердить действие", cancelText = "Отменить действие" } = {},
) => {
	return new Promise((resolve) => {
		const now = Date.now();

		const buttons = [
			new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel(confirmText).setCustomId(`confirm:${now}`),
			new ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel(cancelText).setCustomId(`cancel:${now}`),
		];

		sendFunction({
			...sendOptions,
			components: [
				...(sendOptions?.components || []),
				{
					type: 1,
					components: buttons,
				},
			],
		}).then((message) => {
			const collector = message.createMessageComponentCollector({ time: collectorTime });

			collector.on("collect", (interaction) => {
				if (restrictToId && restrictToId !== interaction.user.id) {
					return error(interaction, "Вы должны самостоятельно запустить эту команду, чтобы взаимодействовать с ней!", {
						messageOptions: { ephemeral: true },
					});
				}

				if (interaction.customId === `confirm:${now}`) {
					resolve({ type: "confirm", interaction });
				} else if (interaction.customId === `cancel:${now}`) {
					resolve({ type: "cancel", interaction });
				}
			});

			collector.on("end", () => {
				resolve({ type: "end" });
			});
		});
	});
};
