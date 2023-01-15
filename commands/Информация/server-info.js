const { SlashCommandBuilder, Constants, ChannelType, time } = require("discord.js");
const Embed = require("../../system/structures/Embed");
const emojis = require("../../data/emojis.json");
const verificationLevels = {
	0: "Отсутствует (0)",
	1: "Низкий (1)",
	2: "Средний (2)",
	3: "Высокий (╯°□°）╯︵  ┻━┻ (3)",
	4: "Очень высокий ┻━┻ミヽ(ಠ益ಠ)ノ彡┻━┻ (4)",
};

module.exports.run = async (interaction) => {
	const owner = await bot.users.fetch(interaction.guild.ownerId).catch(() => null);
	const guildBans = await interaction.guild.bans.fetch({ cache: false });

	// eslint-disable-next-line prettier/prettier
	const onlineCount = interaction.guild.presences.cache.filter((pres) => pres.status === "online").size;
	const dndCount = interaction.guild.presences.cache.filter((pres) => pres.status === "dnd").size;
	const idleCount = interaction.guild.presences.cache.filter((pres) => pres.status === "idle").size;

	const botCount = interaction.guild.members.cache.filter((member) => member.user.bot).size;
	const channels = interaction.guild.channels.cache.filter(
		(channel) => !Constants.ThreadChannelTypes.includes(channel.type),
	);

	return interaction.reply({
		embeds: [
			new Embed()
				.setThumbnail(interaction.guild.iconURL({ size: 4096 }))
				.setTitle(interaction.guild.name)
				.setDescription(
					`${emojis.serverOwner} Владелец: **\`${owner ? owner.tag : "Не найден"}\`**
${emojis.moderationLevel} Уровень верификации: **\`${verificationLevels[interaction.guild.verificationLevel]}\`**`,
				)
				.addField(
					`Участники [\`${Intl.NumberFormat("ru-RU").format(interaction.guild.memberCount)}\`]`,
					`> ${emojis.members} Пользователей **\`${Intl.NumberFormat("ru-RU").format(
						interaction.guild.memberCount - botCount,
					)}\`**
> ${emojis.bot} Ботов **\`${Intl.NumberFormat("ru-RU").format(botCount)}\`**
		
> ${emojis.status_online}Онлайн **\`${Intl.NumberFormat("ru-RU").format(onlineCount)}\`**
> ${emojis.status_dnd}Не беспокоить **\`${Intl.NumberFormat("ru-RU").format(dndCount)}\`**
> ${emojis.status_idle}Нет на месте **\`${Intl.NumberFormat("ru-RU").format(idleCount)}\`**
> ${emojis.status_offline}Оффлайн **\`${Intl.NumberFormat("ru-RU").format(
						interaction.guild.memberCount - onlineCount - dndCount - idleCount,
					)}\`**`,
					true,
				)
				.addField(
					"Статистика",
					`> ${emojis.banHammer} Банов **\`${Intl.NumberFormat("ru-RU").format(guildBans.size)}\`**
> ${emojis.emoji} Эмодзи **\`${interaction.guild.emojis.cache.size}\`**
> ${emojis.sticker} Стикеров **\`${interaction.guild.stickers.cache.size}\`**
> ${emojis.role} Ролей **\`${interaction.guild.roles.cache.size}\`**
> ${emojis.channel_voice} Голосовой онлайн **\`${Intl.NumberFormat("ru-RU").format(
						interaction.guild.voiceStates.cache.filter((state) => state.channelId).size,
					)}\`**

**Каналы [\`${channels.filter((c) => c.type !== ChannelType.GuildCategory).size}\`]**
> ${emojis.channel_text} Текстовых каналов **\`${
						channels.filter((c) => Constants.TextBasedChannelTypes.includes(c.type)).size
					}\`**
> ${emojis.channel_voice} Голосовых каналов **\`${
						channels.filter((c) => Constants.VoiceBasedChannelTypes.includes(c.type)).size
					}\`**`,
					true,
				)
				.addFields([
					{
						name: "Дата создания",
						value: time(parseInt(interaction.guild.createdTimestamp / 1000), "R"),
						inline: false,
					},
					{
						name: "Вы присоединились",
						value: time(parseInt(interaction.member.joinedTimestamp / 1000), "R"),
						inline: false,
					},
				])
				.setFooter({ text: `ID: ${interaction.guild.id}` }),
		],
	});
};

module.exports.command = new SlashCommandBuilder().setName("server-info").setDescription("Информация о сервере.");

module.exports.help = {
	name: this.command.name,
	description: this.command.description,
	memberPermissions: this.command.default_member_permissions,

	cooldown: 5_000,
	category: "Информация",
	hideHelp: false,
};
