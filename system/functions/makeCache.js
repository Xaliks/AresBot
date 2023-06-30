const _ = require("lodash");

module.exports = async (model, id, newCache) => {
	let cache = bot.cache[model].get(id);

	if (!_.isEmpty(newCache)) {
		cache = _.mergeWith({}, cache, newCache, (cacheValue, newCacheValue) => {
			if (_.isArray(newCacheValue)) return newCacheValue;
		});
	}

	if (_.isEmpty(cache) || !cache.id) cache = await bot.database[model].findFirst({ where: { id } });
	if (model === "users" && _.isEmpty(cache.discordUser)) {
		cache.discordUser = await bot.users.fetch(id).catch(_.noop);
	}

	cache.id = id;
	bot.cache[model].set(id, cache);
	return Promise.resolve(cache);
};
