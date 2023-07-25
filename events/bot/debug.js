const Logger = require("../../system/structures/Logger");

module.exports = (...data) => {
	Logger.devLog("Bot", ...data);
};
