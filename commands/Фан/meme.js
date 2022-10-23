const { ApplicationCommandType } = require("discord.js");
const { fetch } = require("undici");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const { result: memes } = await fetch(
		`https://api.dtf.ru/v1.9/user/64966/entries?offset=${Number.prototype.random(0, 500)}`,
		{
			headers: {
				"X-Device-Token": process.env.DTF_API_KEY,
			},
		},
	).then((data) => data.json());

	const meme = memes
		.filter((meme) => meme.type === 1 && meme.cover && meme.blocks?.[0].data.items?.length === 1)
		.random();

	const embed = new Embed()
		.setAuthor({
			name: `DTF / ${meme.subsite.url.split("/").at(-1)}`,
			iconURL: meme.subsite.avatar_url,
			url: meme.url,
		})
		.setImage(meme.cover.thumbnailUrl)
		.setFooter({ text: `👍 - ${meme.favoritesCount} | 💬 - ${meme.commentsCount}` })
		.setTimestamp(Date.now() + meme.date);

	if (meme.title) embed.setTitle(meme.title);

	return interaction.reply({
		embeds: [embed],
	});
};

module.exports.help = {
	name: "meme",
	description: "Рандомный мем",
	type: ApplicationCommandType.ChatInput,
	
	cooldown: 10000, // 10 сек
	category: "Фан",
};
