// dotenv. Thx ShadowPlay#6072
// prettier-ignore
require("node:fs").readFileSync("./.env").toString().split("\n").map(str => str.replace(/((?<!\\)#.*)|(?<!\\)\\/g, "")).filter(x => x[0] && x[1]).map(arr => [arr.split("=")[0], arr.split("=").slice(1).join("=")].map(val => val.endsWith("\r") ? val.slice(0, -1) : val).map(val => val.trim()).map(val => (val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'")) ? val.slice(1, -1) : val)).map(([key, value]) => process.env[key] = value);

const { Client, GatewayIntentBits, Collection, Options } = require("discord.js");
const { readdirSync } = require("node:fs");
const { PrismaClient } = require("@prisma/client");
const { Manager } = require("erela.js");
const { lavalinkNodes } = require("./config.json");
const { YandexMusic } = require("./system/structures/YandexMusicPlugin");
const Logger = require("./system/structures/Logger");

Number.prototype.random = (min, max) => {
	return Math.floor(Math.random() * (max - min + 1)) + min;
};

Array.prototype.shuffle = () => {
	for (let i = this.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[this[i], this[j]] = [this[j], this[i]];
	}

	return this;
};
Array.prototype.random = function () {
	return this[Math.floor(Math.random() * this.length)];
};

global.bot = new Client({
	intents: [
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.GuildPresences,
		GatewayIntentBits.GuildVoiceStates,
		GatewayIntentBits.MessageContent,
	],
	makeCache: Options.cacheWithLimits({
		...Options.defaultMakeCacheSettings,
		MessageManager: 10,
	}),
	failIfNotExists: false,
});
global.bot.player = new Manager({
	plugins: [new YandexMusic()],
	nodes: lavalinkNodes,
	send(id, payload) {
		const guild = global.bot.guilds.cache.get(id);
		if (guild) guild.shard.send(payload);
	},
});
global.bot.commands = new Collection();
global.bot.timestamps = new Map();
global.bot.temp = new Collection();
global.bot.functions = {};
global.bot.database = new PrismaClient();

for (const category of readdirSync("./events")) {
	for (const file of readdirSync(`./events/${category}`)) {
		const eventName = file.slice(0, -3);

		try {
			if (category === "bot") bot.on(eventName, require(`./events/${category}/${file}`));
			if (category === "music") bot.player.on(eventName, require(`./events/${category}/${file}`));

			Logger.log(`EVENTS / ${category}`, `Загружен ивент ${Logger.color([36, 39])(eventName)}`);
		} catch (error) {
			Logger.error(`EVENTS / ${category} / ${eventName}`, error);
		}
	}
}
console.log(" ");
for (const file of readdirSync("./system/functions/")) {
	global.bot.functions[file.slice(0, -3)] = require(`./system/functions/${file}`);
}

global.bot.database.$use(async (params, next) => {
	let result = await next(params);

	if (["update", "upsert", "findFirst"].includes(params.action)) {
		if (Object.keys(result || {}).length) {
			switch (params.model) {
				case "Member": {
					const member = await bot.guilds.cache
						.get(process.env.BOT_GUILD)
						.members.fetch(result.memberId);
					if (!member) break;

					member.cache = result;
					break;
				}

				default: {
					break;
				}
			}
		} else if (params.action === "findFirst") {
			result = require("./data/defaultModels")[params.model];
		}
	}

	return result;
});

global.bot.on("raw", (d) => global.bot.player.updateVoiceState(d));
process.on("unhandledRejection", (error) => Logger.error("unhandledRejection", error));
global.global.bot.login(process.env.BOT_TOKEN);
