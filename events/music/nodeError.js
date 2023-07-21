const Logger = require("../../system/structures/Logger");

module.exports = (node, ...error) => {
	Logger.error(`Music ${Logger.color([36, 39])(node.name)}`, ...error);
};
