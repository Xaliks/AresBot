const {
	SlashCommandBuilder,
	SlashCommandUserOption,
	SlashCommandStringOption,
	PermissionFlagsBits,
} = require("discord.js");

module.exports.run = async (interaction) => {
	const user = interaction.options.getUser("пользователь");
	const reason = interaction.options.getString("причина");

	if (!user) {
		return bot.functions.error(interaction, "Этого пользователя не существует!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	const guildBans = await bot.guilds.cache.get(process.env.BOT_GUILD).bans.fetch({ cache: true });
	if (!guildBans.has(user.id)) {
		return bot.functions.error(interaction, "Этот пользователь не в бане!", {
			command: this,
			messageOptions: { ephemeral: true },
		});
	}

	return bot.functions.punish(interaction, 5, user, { reason });
};

module.exports.command = new SlashCommandBuilder()
	.setName("unban")
	.setDescription("Разбанить пользователя")
	.addUserOption(new SlashCommandUserOption().setRequired(true).setName("пользователь").setDescription("Пользователь."))
	.addStringOption(new SlashCommandStringOption().setRequired(false).setName("причина").setDescription("Причина разбана."))
	.setDefaultMemberPermissions(PermissionFlagsBits.BanMembers);

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: null,
	category: "Модерация",
	hideHelp: true,
};
