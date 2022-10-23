const { Colors, escapeMarkdown, ChannelType } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (member, channel) => {
	bot.functions.log("voiceState", {
		embeds: [
			new Embed()
				.setTitle("Участник зашёл в голосовой канал")
				.setThumbnail(member.user.displayAvatarURL({ size: 4096 }))
				.setColor(Colors.Green)
				.addFields([
					{
						name: "Участник",
						value: `${member} (**${escapeMarkdown(member.user.tag)}** - \`${member.id}\`)`,
						inline: false,
					},
					{
						name: "Канал",
						value: `${channel} (**${escapeMarkdown(channel.name)}** - \`${channel.id}\`)`,
						inline: false,
					},
				]),
		],
	});

	if (channel.id === process.env.BOT_GUILD_VOICEROOM_CHANNEL) {
		const channelData = await bot.database.voiceMember.findFirst({
			where: { memberId: member.id },
		});

		const createdChannel = await channel.guild.channels
			.create({
				type: ChannelType.GuildVoice,
				parent: process.env.BOT_GUILD_VOICEROOM_CATEGORY,
				...channelData,
				name: channelData?.name || `Канал ${member.nickname || member.user.username}`,
			})
			.catch((e) => {
				member.voice.disconnect();
				member.user
					.send(
						`Ваш ник содержит запрещённые слова для создания канала, либо произошла какая то внутренняя ошибка!\n
||${e.name || e}||`,
					)
					.catch(() => null);

				console.error(e);
			});

		if (createdChannel) {
			member.voice
				.setChannel(createdChannel)
				.catch((error) => {
					createdChannel.delete();

					console.error(error);

					return null;
				})
				.then(async (member) => {
					if (!member) return;

					createdChannel.cache = await bot.database.voiceMember.upsert({
						where: { memberId: member.id },
						update: { name: createdChannel.name },
						create: { memberId: member.id, name: createdChannel.name },
					});

					await bot.database.voiceChannel.create({
						data: {
							ownerId: member.id,
							channelId: createdChannel.id,
						},
					});
				});
		}
	}
};
