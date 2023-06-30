const { Colors } = require("discord.js");

module.exports = {
	BotUpdateCooldown: 15_000,
	BotId: "1002654460562116760",
	GuildId: "690120387828514851",
	DevLogs: true,

	lavalinkNodes: [
		{
			identifier: "1",
			host: "d6.apexnodes.xyz",
			port: 20185,
			password: "AresBot haha",
			secure: false,
		},
	],

	SuggestionsChannel: "1076971958287216671",
	VoiceRoomCreateChannel: "986607926141669436",
	VoiceRoomCategory: "986607923578933348",

	RoleYoutube: "1020733078651551824",
	RoleNews: "1023148915954040882",

	logThreads: {
		users: "1123992171746439269",
		messages: "1124019166521868340",
		orders: "1124025576152375326",
		cases: "1124390685307584583",
		voice: "1124034808633372846",
	},

	caseColors: {
		mute: Colors.Orange,
		warn: null,
		ban: Colors.Red,
		unmute: Colors.Green,
		unban: Colors.Green,
		auto_unmute: Colors.Green,
		auto_unban: Colors.Green,
	},

	caseTypes: {
		mute: "Мут",
		warn: "Предупреждение",
		ban: "Бан",
		unmute: "Размут",
		unban: "Разбан",
		auto_unmute: "Авто-Размут",
		auto_unban: "Авто-Разбан",
	},

	muteReasons: [
		["Общение на иностранном языке", 3600000], // 1 час
		["Засорение чата", 7200000], // 2 часа
		["Капс", 1800000], // полчаса
		["Оффтоп", 1800000], // полчаса
		["Неуважительное отношение к участнику сервера и/или его родных", 10800000], // 3 часа
		["Дезинформация", 3600000], // 1 час
		["Попрошайничество", 3600000], // 1 час
		["Реклама / Продажа", 43200000], // 12 часов
		["Неадекватное поведение", 14400000], // 4 часа
		["Разжигание конфликта", 10800000], // 3 часа
		["Распространение файлов, содержащих материалы противного характера", 43200000], // 12 часов
		["Пинг без причины", 3600000], // 1 час
		["Затрагивание политических тем", 7200000], // 2 часа
	],

	/* eslint-disable no-multi-spaces */
	/* eslint-disable prettier/prettier */
	bannedWords: [
  	"fuck",      "bitch",      "bondge",      "cum",
  	"fisting",   "cock",       "pornhub",     "suck my dick",
  	"fucking",   "retard",     "faggot",      "creampie",
  	"cunt",      "porno",      "blowjob",     "kys",
  	"nigger",    "bdsm",       "shit",        "spik",
  	"poon",      "bullshit",   "whore",       "horny",
  	"big dick",  "dick",       "xvideos",     "hentai",
  	"cumshot",   "gang bang",  "slut",        "deepthroat",
	  "tits",      "fingering",  "bullshit",    "asshole",
	  "dildo",     "foreskin",   "vibrator",    "orgy",
	  "cunt",      "bukkake",    "doggy style", "butt plug",
	  "milf",      "wank",       "bondage",     "orgasm",
	  "cumming",   "asscock",    "assfuck",     "assnigger",
  	"assbanger", "asslicker",  "asshat",      "asswipe",
	  "choad",     "dickfucker", "pissflaps",   "wanker"
	],
};
