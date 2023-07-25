const Logger = require("../../system/structures/Logger");

module.exports = (name, ...data) => {
	Logger.devLog(`Music ${Logger.color([36, 39])(name)}`, ...data);
};
