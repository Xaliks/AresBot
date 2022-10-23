const Logger = require("../../system/structures/Logger");

module.exports = (node) => {
	Logger.log("MUSIC / NODE", `Нода ${Logger.color([36, 39])(node.options.identifier)} подключена!`);
};
