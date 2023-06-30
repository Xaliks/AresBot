const { ChannelType, PermissionFlagsBits, Colors, escapeMarkdown, time } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = async (voiceState, switched = false) => {
	// т.к. member и channel это геттеры, то получаю их самостоятельно
	// участник может выйти, а канал удалиться
	const member = await voiceState.guild.members.fetch(voiceState.id).catch(_.noop);
	const channel = voiceState.guild.channels.cache.get(voiceState.channelId);

	if (!member) return;

	if (!switched) {
		bot.functions.serverLog("voice", {
			content: `${time(Math.round(Date.now() / 1_000), "d")} ${time(Math.round(Date.now() / 1_000), "T")} <@${
				voiceState.id
			}>`,
			embeds: [
				new Embed()
					.setColor(Colors.Green)
					.setAuthor({
						name: `${voiceState.member.user.username} / ${voiceState.id}`,
						iconURL: voiceState.member.user.displayAvatarURL(),
					})
					.setURL(channel.url)
					.setTitle("Заход в канал")
					.setDescription(`Канал ${channel} / **${escapeMarkdown(channel.name)}** / \`${channel.id}\``)
					.setTimestamp(null),
			],
		});
	}

	// Приватки
	if (channel.id === bot.config.VoiceRoomCreateChannel) {
		if (bot.config.bannedWords.some((bannedWord) => member.user.username.includes(bannedWord))) {
			await voiceState.disconnect().catch(_.noop);
			return member.send("Извините, но ваш ник содержит запрещённые слова для создания канала!").catch(_.noop);
		}

		const parent = voiceState.guild.channels.cache.get(bot.config.VoiceRoomCategory);
		const permissionOverwrites = parent.permissionOverwrites.cache.map((overwrite) => overwrite.toJSON());
		permissionOverwrites.push({
			id: voiceState.id,
			type: 1,
			allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
		});

		const createdChannel = await voiceState.guild.channels.create({
			type: ChannelType.GuildVoice,
			parent,
			permissionOverwrites,
			name: `Канал ${member.user.username}`,
		});

		try {
			await voiceState.setChannel(createdChannel);

			await bot.database.voiceChannels.create({
				data: { id: createdChannel.id, ownerId: voiceState.id },
			});
		} catch {
			await bot.database.voiceChannels
				.delete({
					where: { id: createdChannel.id },
				})
				.catch(_.noop);

			await createdChannel.delete().catch(_.noop);
		}
	}
};
