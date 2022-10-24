const { ButtonBuilder, ButtonStyle, InteractionResponse } = require("discord.js");
const error = require("../functions/error");

class Paginator {
	constructor({
		sendOptions,
		restrictToId,
		messageSendFunction,
		messageEditFunction,
		pageSwitchFunction,
		collectTime = 60000,
		startPage = 1,
		totalPages,
	} = {}) {
		this.sendOptions = sendOptions;
		this.pageSwitchFunction = pageSwitchFunction;
		this.messageSendFunction = messageSendFunction;
		this.messageEditFunction = messageEditFunction;
		this.restrictToId = restrictToId;
		this.collectTime = collectTime;
		this.currentPage = startPage;
		this.totalPages = totalPages;
	}

	async start() {
		const now = Date.now();

		const buttons = [
			new ButtonBuilder()
				.setEmoji("◀️")
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(this.currentPage === 1)
				.setCustomId(`left:${now}`),
			new ButtonBuilder()
				.setEmoji("▶️")
				.setStyle(ButtonStyle.Secondary)
				.setDisabled(this.totalPages === this.currentPage)
				.setCustomId(`right:${now}`),
		];

		this.message = await this.messageSendFunction({
			...this.sendOptions,
			components: [
				...(this.sendOptions?.components || []),
				{
					type: 1,
					components: buttons,
				},
			],
		});

		const collector = this.message.createMessageComponentCollector({ time: this.collectTime });
		collector.on("collect", async (interaction) => {
			if (this.restrictToId && this.restrictToId !== interaction.user.id) {
				return error(
					interaction,
					"Вы должны самостоятельно запустить эту команду, чтобы взаимодействовать с ней!",
					{
						messageOptions: { ephemeral: true },
					},
				);
			}

			if (!buttons.some((button) => button.data.custom_id === interaction.customId)) return;

			await interaction.deferUpdate();

			if (interaction.customId === `left:${now}`) --this.currentPage;
			if (interaction.customId === `right:${now}`) ++this.currentPage;

			const editOptions = await this.pageSwitchFunction(this.currentPage, interaction);
			if (!editOptions) return;

			buttons[0].setDisabled(this.currentPage === 1);
			buttons[1].setDisabled(this.currentPage === this.totalPages);

			this.message = await this.messageEditFunction(
				{
					...editOptions,
					components: [
						...(editOptions.components || []),
						{
							type: 1,
							components: buttons,
						},
					],
				},
				this.message,
			);
		});

		collector.on("end", async () => {
			const message =
				this.message instanceof InteractionResponse
					? await this.message.interaction.channel.messages
							.fetch({ message: this.message.interaction.id, force: true })
							.catch(() => null)
					: await this.message.fetch(true).catch(() => null);

			if (!message) return;

			message.components.at(-1).components[0].data.disabled = true;
			message.components.at(-1).components[1].data.disabled = true;

			this.messageEditFunction({ components: message.components }, message);
		});

		return this.message;
	}
}

module.exports = Paginator;
