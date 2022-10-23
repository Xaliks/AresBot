const Logger = require("../../system/structures/Logger");

module.exports = (node, error) => {
	Logger.error(`MUSIC / NODE / ${node.options.identifier}`, error);
};
