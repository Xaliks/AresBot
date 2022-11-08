const { ApplicationCommandType } = require("discord.js");
const { fetch } = require("undici");
const _ = require("underscore");
const Embed = require("../../system/structures/Embed");

module.exports.run = async (interaction) => {
	const { result } = await fetch(
		`https://api.dtf.ru/v1.9/user/64966/entries?offset=${_.random(500)}`,
		{
			headers: {
				"X-Device-Token": process.env.DTF_API_KEY,
			},
		},
	).then((data) => data.json());

	const memes = result.filter(
		(meme) => meme.type === 1 && meme.cover && meme.blocks?.[0].data.items?.length === 1,
	);
	const meme = memes[_.random(memes.length - 1)];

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

	cooldown: 5000, // 5 сек
	category: "Фан",
};
