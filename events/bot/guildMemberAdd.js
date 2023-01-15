const { Colors, escapeMarkdown } = require("discord.js");
const _ = require("lodash");
const Embed = require("../../system/structures/Embed");

module.exports = async (member) => {
	bot.functions.serverLog("member", {
		embeds: [
			new Embed()
				.setTitle("Участник присоединился")
				.setThumbnail(member.user.displayAvatarURL({ size: 4096 }))
				.setColor(Colors.Green)
				.setFooter({ text: `Участников на сервере: ${member.guild.memberCount}` })
				.setDescription(`Аккаунт создан: **<t:${parseInt(member.user.createdTimestamp / 1000)}:R>**`)
				.addFields([
					{
						name: "Участник",
						value: `${member} (**${escapeMarkdown(member.user.tag)}** - \`${member.id}\`)`,
						inline: false,
					},
				]),
		],
	});

	const msg = await member.guild.channels.cache.get("690122364834545666").send({
		content: `Добро пожаловать, ${member}! 

<:aresPoint:1022954085168713808>Ознакомьтесь с основной информацией о сервере в <#1023142884570038292>.
<:aresPoint:1022954085168713808>Прочитайте правила, которые нужно соблюдать, в <#1022953408296132718>.
<:aresPoint:1022954085168713808>Возьмите роли привилегий и оповещений в <#1023142950059921428>.`,
	});

	_.delay(() => msg.delete().catch(_.noop), 45000);
};
