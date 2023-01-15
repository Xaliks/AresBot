const { Colors, escapeMarkdown, ChannelType, PermissionFlagsBits } = require("discord.js");
const Embed = require("../../system/structures/Embed");

module.exports = async (member, channel) => {
	bot.functions.serverLog("voiceState", {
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
		const createdChannel = await channel.guild.channels.create({
			type: ChannelType.GuildVoice,
			parent: process.env.BOT_GUILD_VOICEROOM_CATEGORY,
			permissionOverwrites: [
				{
					id: member.id,
					type: 1,
					allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
				},
			],
			name: `Канал ${member.user.tag}`,
		});

		try {
			await member.voice.setChannel(createdChannel);

			await bot.database.voiceChannel.create({
				data: {
					id: createdChannel.id,
					ownerId: member.id,
				},
			});
		} catch (error) {
			await createdChannel.delete();
		}
	}
};
