const { PermissionsBitField } = require("discord.js");

const PermissionsFlags = {
	...PermissionsBitField.Flags,
	StageModerator: PermissionsBitField.StageModerator,
};
const permissions = {
	CreateInstantInvite: "Создавать приглашения",
	KickMembers: "Выгонять участников",
	BanMembers: "Банить участников",
	Administrator: "Администратор",
	ManageChannels: "Управлять каналами",
	ManageGuild: "Управлять сервером",
	AddReactions: "Добавлять реакции",
	ViewAuditLog: "Смотреть журнал аудита",
	PrioritySpeaker: "Использовать приоритетный режим",
	Stream: "Проводить стримы",
	ViewChannel: "Видеть каналы",
	SendMessages: "Отправлять сообщения",
	SendTTSMessages: "Отправлять TTS-сообщения",
	ManageMessages: "Управлять сообщениями",
	EmbedLinks: "Встраивать ссылки",
	AttachFiles: "Прикреплять файлы",
	ReadMessageHistory: "Читать историю сообщений",
	MentionEveryone: "Упоминать everyone",
	UseExternalEmojis: "Использовать внешние эмодзи",
	ViewGuildInsights: "Смотреть аналитику сервера",
	Connect: "Присоединяться к голосовым каналам",
	Speak: "Говорить в голосовых каналах",
	MuteMembers: "Отключать микрофон участникам",
	DeafenMembers: "Отключать звук участникам",
	MoveMembers: "Перемещать участников",
	StageModerator: "Модератор трибуны",
	UseVAD: "Использовать активацию по голосу",
	ChangeNickname: "Менять никнейм",
	ManageNicknames: "Управлять никнеймами",
	ManageRoles: "Управлять ролями",
	ManageWebhooks: "Управлять вебхуками",
	ManageEmojisAndStickers: "Управлять эмодзи и стикерами",
	UseApplicationCommands: "Использовать слэш-команды",
	RequestToSpeak: "Попросить выступить",
	ManageEvents: "Управлять событиями",
	ManageThreads: "Управлять ветками",
	CreatePublicThreads: "Создавать публичные ветки",
	CreatePrivateThreads: "Создавать приватные ветки",
	UseExternalStickers: "Использовать внешние стикеры",
	SendMessagesInThreads: "Отправлять сообщения в ветках",
	UseEmbeddedActivities: "Использовать Activity в голосовых каналах",
	ModerateMembers: "Отправлять участников подумать о своём поведении",
};

for (const permissionFlag in PermissionsFlags) {
	if (!(PermissionsFlags[permissionFlag] in permissions)) {
		permissions[PermissionsFlags[permissionFlag]] = permissions[permissionFlag];
	}
}

module.exports = {
	...permissions,
	Flags: PermissionsFlags,
};
