const Logger = require("../../system/structures/Logger");

module.exports = (node) => {
	Logger.devLog("Music", `Нода ${Logger.color([36, 39])(node.name)} отключена (disconnected).`);
};
