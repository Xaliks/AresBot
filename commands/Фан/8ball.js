const {
	ApplicationCommandType,
	ApplicationCommandOptionType,
	escapeMarkdown,
} = require("discord.js");
const _ = require("underscore");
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

module.exports.help = {
	name: "8ball",
	description: "Хрустальный шар, который отвечает на вопросы",
	type: ApplicationCommandType.ChatInput,
	options: [
		{
			name: "вопрос",
			description: "Вопрос",
			type: ApplicationCommandOptionType.String,
			required: true,
			minLength: 2,
			maxLength: 500,
		},
	],

	cooldown: 10000, // 10 сек
	category: "Фан",
};
