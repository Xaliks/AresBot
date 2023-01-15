const { SlashCommandStringOption, SlashCommandBuilder } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const text = interaction.options.getString("эмодзи");
	const embed = new Embed().setAuthor({
		name: interaction.guild.name,
		iconURL: interaction.guild.iconURL(),
	});

	const discordEmoji = text.match(/<(a)?:(\w+):(\d{17,19})>/);
	if (discordEmoji) {
		const url = `https://cdn.discordapp.com/emojis/${discordEmoji[3]}.${discordEmoji[1] ? "gif" : "png"}`;

		embed.setTitle(discordEmoji[2]);
		embed.setURL(url);
		embed.setImage(url);
		embed.setFooter({ text: `ID: ${discordEmoji[3]}` });

		return interaction.reply({ embeds: [embed] });
	}

	return bot.functions.error(interaction, "Эмодзи не найден!", {
		command: this,
		messageOptions: { ephemeral: true },
	});
};

module.exports.command = new SlashCommandBuilder()
	.setName("emoji-info")
	.setDescription("Информация об эмодзи.")
	.addStringOption(new SlashCommandStringOption().setRequired(true).setName("эмодзи").setDescription("Эмодзи."));

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 3_000,
	category: "Информация",
	hideHelp: false,
};
