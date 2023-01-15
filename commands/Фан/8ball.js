const { SlashCommandBuilder, SlashCommandStringOption, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");
const answers = [
	"Да.",
	"Нет.",
	"Мои источники говорят да.",
	"Вероятно да.",
	"Я не знаю.",
	"Может быть, когда-нибудь.",
	"Спроси меня позже :eyes:",
	"Прогноз хороший.",
	"Знаки указывают на да.",
	"Конечно!",
	"Абсолютно.",
	"Не.",
	"Нет, спасибо, я не смогу это сделать.",
	"Ни за что!",
	"Это точно.",
	"Без сомнения.",
	"Определенно да.",
	"Насколько я понимаю, да.",
];

module.exports.run = async (interaction) => {
	const question = interaction.options.get("вопрос").value;

	return interaction.reply({
		embeds: [
			new Embed()
				.setThumbnail(
					"https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/8-Ball_Pool.svg/1024px-8-Ball_Pool.svg.png",
				)
				.setDescription(escapeMarkdown(question))
				.addField({ name: "Ответ", value: answers[_.random(answers.length - 1)] }),
		],
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("8ball")
	.setDescription("Хрустальный шар, отвечающий на вопросы.")
	.addStringOption(
		new SlashCommandStringOption()
			.setRequired(true)
			.setName("вопрос")
			.setDescription("Вопрос шару.")
			.setMinLength(2)
			.setMaxLength(500),
	);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	category: "Фан",
	hideHelp: false,
};
