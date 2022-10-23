const { ActivityType } = require("discord.js");

const activityTypes = {
	Playing: "Играет в",
	Streaming: "Стримит",
	Listening: "Слушает",
	Watching: "Смотрит",
	Competing: "Соревнуется в",
};

for (const activityType in ActivityType) {
	if (!(activityType in activityTypes)) {
		activityTypes[activityType] = activityTypes[ActivityType[activityType]];
	}
}

module.exports = {
	...activityTypes,
	Flags: ActivityType,
};
