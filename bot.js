// dotenv. Thx ShadowPlay#6072
// eslint-disable-next-line prettier/prettier
require("node:fs").readFileSync("./.env").toString().split("\n").map(str => str.replace(/((?<!\\)#.*)|(?<!\\)\\/g, "")).filter(x => x[0] && x[1]).map(arr => [arr.split("=")[0], arr.split("=").slice(1).join("=")].map(val => val.endsWith("\r") ? val.slice(0, -1) : val).map(val => val.trim()).map(val => (val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'")) ? val.slice(1, -1) : val)).map(([key, value]) => process.env[key] = value);

const { Client, GatewayIntentBits, Partials, Collection } = require("discord.js");
const { readdirSync } = require("node:fs");
const { PrismaClient } = require("@prisma/client");
const _ = require("lodash");
const { Manager } = require("./system/structures/Erela");
const Logger = require("./system/structures/Logger");
const defaultData = require("./system/prisma/defaultData");

global.bot = new Client({
	intents: [
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.GuildModeration,
		GatewayIntentBits.GuildVoiceStates,
		GatewayIntentBits.GuildMessageReactions,
		GatewayIntentBits.MessageContent,
	],
	partials: [Partials.Message, Partials.Channel],
	failIfNotExists: false,
});

bot.config = require("./config");
bot.player = new Manager({
	nodes: bot.config.lavalinkNodes,
	send(id, payload) {
		const guild = global.bot.guilds.cache.get(id);
		if (guild) guild.shard.send(payload);
	},
});
bot.commands = new Collection();
bot.timestamps = new Map();
bot.functions = {};
bot.temp = new Collection();
bot.cache = {
	users: new Collection(),
	voiceChannels: new Collection(),
	cases: new Collection(),
};

for (const file of readdirSync("./system/functions/")) {
	bot.functions[file.slice(0, -3)] = require(`./system/functions/${file}`);
}

bot.database = new PrismaClient().$extends({
	query: {
		$allModels: {
			$allOperations: async ({ model, operation, args, query }) => {
				let result = await getResult();

				if (["createMany", "deleteMany", "updateMany", "count", "aggregate", "groupBy"].includes(operation)) {
					return result;
				}

				const collectionName = _.lowerFirst(model);

				if (collectionName in bot.cache && !("select" in (args || {}))) {
					// Удаляем из кеша
					if (["delete"].includes(operation)) {
						if (result.id) bot.cache[collectionName].delete(result.id);

						return result;
					}

					// Меняем кеш
					if (_.isArray(result)) return result.map(updateCache);
					result = updateCache(result);

					if (!result.id) return result;

					result = await bot.functions.makeCache(collectionName, result.id, result);
				}

				return result;

				function updateCache(document) {
					// Выставляем значения по умолчанию
					document = _.mergeWith({}, defaultData[model], document || {}, (defaultValue, documentValue) => {
						if (documentValue === null) return defaultValue;
					});

					if (document.id) {
						const cache = bot.cache[collectionName];
						// Обновляем документ отсутствующими значениями из кеша (если есть)
						if (cache.get(document.id)) {
							document = _.mergeWith({}, cache.get(document.id), document, (cacheValue, documentValue) => {
								if (_.isArray(documentValue)) return documentValue;
							});
						} else cache.set(document.id, document);
					}

					return document;
				}

				async function getResult() {
					return query(args).catch((error) => {
						// https://www.prisma.io/docs/reference/api-reference/error-reference#p2033
						if (error.code === "P2034") return getResult();

						throw error;
					});
				}
			},
		},
	},
});

bot.login(process.env.BotToken);
bot.on("ready", require("./events/bot/ready"));
bot.on("raw", (d) => global.bot.player.updateVoiceState(d));
process.on("unhandledRejection", (...error) => Logger.error("unhandledRejection", ...error));
