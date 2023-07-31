const {
	ButtonBuilder,
	ButtonStyle,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	InteractionResponse,
} = require("discord.js");
const _ = require("lodash");
const error = require("../functions/error");

class Paginator {
	constructor({
		sendOptions,
		restrictToId,
		messageSendFunction,
		pageSwitchFunction,
		collectTime = 120_000,
		startPage = 1,
		totalPages,
		disableButtons = false,
		showPages = true,
	} = {}) {
		this.sendOptions = sendOptions;
		this.pageSwitchFunction = pageSwitchFunction;
		this.messageSendFunction = messageSendFunction;
		this.restrictToId = restrictToId;
		this.collectTime = collectTime;
		this.currentPage = Math.min(startPage, totalPages);
		this.totalPages = totalPages;
		this.disableButtons = disableButtons;
		this.showPages = showPages;
	}

	async start() {
		const now = Date.now();

		const buttons = new Map();
		buttons.set(
			"left",
			new ButtonBuilder()
				.setCustomId(`${now}left`)
				.setStyle(ButtonStyle.Primary)
				.setDisabled(this.totalPages === 1 || (this.disableButtons && this.currentPage === 1))
				.setEmoji("◀️")
				.setLabel("Назад"),
		);
		if (this.showPages) {
			buttons.set(
				"pages",
				new ButtonBuilder()
					.setCustomId(`${now}pages`)
					.setStyle(ButtonStyle.Secondary)
					.setDisabled(this.totalPages === 1)
					.setLabel(`${this.currentPage} / ${this.totalPages}`),
			);
		}
		buttons.set(
			"right",
			new ButtonBuilder()
				.setCustomId(`${now}right`)
				.setStyle(ButtonStyle.Primary)
				.setDisabled(this.totalPages === 1 || (this.disableButtons && this.currentPage === this.totalPages))
				.setEmoji("▶️")
				.setLabel("Вперёд"),
		);

		if (this.totalPages > 1) {
			// InteractionResponse | Message
			this.message = await this.messageSendFunction({
				...this.sendOptions,
				components: [
					...(this.sendOptions?.components || []),
					{
						type: 1,
						components: [...buttons.values()],
					},
				],
			});

			let message = this.message;
			if (this.message instanceof InteractionResponse) message = await Object.freeze(this.message).fetch();

			const collector = message.createMessageComponentCollector({ time: this.collectTime });

			collector.on("collect", async (interaction) => {
				const type = interaction.customId.slice(`${now}`.length);
				if (!buttons.has(type)) return;

				if (this.restrictToId && this.restrictToId !== interaction.user.id) {
					return error(interaction, "Вы должны самостоятельно запустить эту команду, чтобы взаимодействовать с ней!");
				}

				if (type === "pages") {
					await interaction.showModal(
						new ModalBuilder()
							.setCustomId(`${now}`)
							.setTitle("Переход на страницу")
							.addComponents({
								type: 1,
								components: [
									new TextInputBuilder()
										.setCustomId("page")
										.setLabel(`Страница // Всего страниц: ${this.totalPages}`)
										.setMinLength(1)
										.setMaxLength(String(this.totalPages).length)
										.setRequired(true)
										.setStyle(TextInputStyle.Short),
								],
							}),
					);

					await interaction
						.awaitModalSubmit({ filter: (interaction) => interaction.customId === `${now}`, time: 2 * 60_000 })
						.catch(_.noop)
						.then((interaction) => {
							const selectedPage = parseInt(interaction.fields.getTextInputValue("page"));

							if (isNaN(selectedPage) || selectedPage < 1) this.currentPage = 1;
							else if (selectedPage > this.totalPages) this.currentPage = this.totalPages;
							else this.currentPage = selectedPage;

							return interaction.deferUpdate();
						});
				}

				if (type === "left") {
					if (this.currentPage === 1) this.currentPage = this.totalPages;
					else --this.currentPage;
				}
				if (type === "right") {
					if (this.currentPage === this.totalPages) this.currentPage = 1;
					else -++this.currentPage;
				}

				const editOptions = await this.pageSwitchFunction(this.currentPage, interaction);
				if (!editOptions) return;

				if (this.disableButtons) {
					buttons.get("left").setDisabled(this.currentPage === 1);
					buttons.get("right").setDisabled(this.currentPage === this.totalPages);
				}

				buttons.get("pages")?.setLabel(`${this.currentPage} / ${this.totalPages}`);

				await interaction[interaction.deferred || interaction.replied ? "editReply" : "update"]({
					...editOptions,
					components: [
						...(editOptions.components || []),
						{
							type: 1,
							components: [...buttons.values()],
						},
					],
				});
			});

			collector.on("end", async () => {
				let components;

				if (this.message instanceof InteractionResponse) {
					components = await Object.freeze(this.message)
						.fetch()
						.then((message) => message.components);
				} else components = this.message.components;

				for (const row of components) {
					for (const component of row.components) {
						if (buttons.has((component.customId ?? component.custom_id).slice(`${now}`.length))) {
							component.data.disabled = true;
						}
					}
				}

				this.message.edit({ components });
			});
		}
	}
}

module.exports = Paginator;
