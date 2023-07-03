const {
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	StringSelectMenuBuilder,
	PermissionFlagsBits,
	UserSelectMenuBuilder,
	OverwriteType,
	ButtonBuilder,
	ButtonStyle,
	PermissionsBitField,
	PermissionOverwrites,
} = require("discord.js");
const { fetch } = require("undici");
const _ = require("lodash");
const Embed = require("../system/structures/Embed");
const aresRoles = require("../data/aresRoles");

module.exports = async (interaction) => {
	const [, commandName, ...args] = interaction.customId.split(":");

	const channel = interaction.guild.channels.cache.get(interaction.member.voice.channelId);
	const cacheChannel = bot.cache.voiceChannels.get(channel?.id);

	if (!cacheChannel) return bot.functions.error(interaction, "Вы должны находиться в приватке!");

	if (commandName === "owner") {
		const actionType = args.shift();

		if (actionType === "transfer") {
			if (cacheChannel.ownerId !== interaction.user.id) {
				return bot.functions.error(interaction, "Вы не владелец приватки!");
			}

			await interaction.deferUpdate();

			const membersType = args.shift();
			if (!membersType) {
				const inVoiceMembers = channel.members.filter((member) => member.id !== interaction.user.id);

				return interaction.editReply({
					content: `### :warning: Передача прав на приватку полностью забирает их у вас!

Пожалуйста, выберите участника, которому вы хотите передать права на приватку.

Если участника нет в вашей приватке, воспользуйтесь поиском среди всех участников сервера.`,
					components: _.chunk(inVoiceMembers.toJSON(), 25)
						.map((members, index) => {
							return {
								type: 1,
								components: [
									new StringSelectMenuBuilder()
										.setCustomId(`voiceRooms:${commandName}:${actionType}:select`)
										.setMaxValues(1)
										.setPlaceholder(`Среди участников приватки ${index * 25 + 1}-${index * 25 + 25}`)
										.setOptions(
											...members.map((member) => {
												return { label: member.user.username, value: member.id };
											}),
										),
								],
							};
						})
						.concat([
							{
								type: 1,
								components: [
									new UserSelectMenuBuilder()
										.setCustomId(`voiceRooms:${commandName}:${actionType}:all`)
										.setMaxValues(1)
										.setPlaceholder("Среди всех (впишите никнейм)"),
								],
							},
						]),
				});
			}

			const member =
				membersType === "all"
					? interaction.members.first()
					: await interaction.guild.members.fetch(interaction.values[0]).catch(_.noop);

			if (!member) {
				return bot.functions.error(
					interaction,
					"Что-то произошло, и я не смог найти участника! Похоже, что участник вышел с сервера.",
				);
			}

			if (member.id === interaction.user.id) {
				return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!");
			}

			await bot.database.voiceChannels.update({
				where: { id: channel.id },
				data: { ownerId: member.id },
			});

			return interaction.editReply({
				content: `Вы передали права на приватку участнику ${member}!`,
				components: [],
			});
		}

		if (actionType === "get") {
			await interaction.deferUpdate();

			if (cacheChannel.ownerId === interaction.user.id) {
				return bot.functions.error(interaction, "Вы уже владелец приватки!");
			}

			if (channel.members.has(cacheChannel.ownerId)) {
				return bot.functions.error(interaction, "Владелец приватки находится в канале!");
			}

			await bot.database.voiceChannels.update({
				where: { id: channel.id },
				data: { ownerId: interaction.user.id },
			});

			return interaction.editReply({
				content: "Теперь вы владелец приватки!",
				components: [],
			});
		}

		return interaction.reply({
			ephemeral: true,
			content: "Что вы хотите сделать?",
			components: [
				{
					type: 1,
					components: [
						new ButtonBuilder()
							.setCustomId(`voiceRooms:${commandName}:transfer`)
							.setStyle(ButtonStyle.Secondary)
							.setLabel("Передать права"),
						new ButtonBuilder()
							.setCustomId(`voiceRooms:${commandName}:get`)
							.setStyle(ButtonStyle.Secondary)
							.setLabel("Забрать права"),
					],
				},
			],
		});
	}

	if (cacheChannel.ownerId !== interaction.user.id) return bot.functions.error(interaction, "Вы не владелец приватки!");

	if (commandName === "name") {
		if (!interaction.isModalSubmit()) {
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`voiceRooms:${commandName}`)
					.setTitle("Введите новое имя приватки")
					.addComponents({
						type: 1,
						components: [
							new TextInputBuilder()
								.setCustomId("name")
								.setMaxLength(35)
								.setRequired(true)
								.setStyle(TextInputStyle.Short)
								.setLabel("Имя приватки")
								.setPlaceholder(interaction.user.username),
						],
					}),
			);
		}

		await interaction.deferReply({ ephemeral: true });

		const newName = interaction.fields.getTextInputValue("name").trim();

		if (bot.config.bannedWords.some((bannedWord) => newName.includes(bannedWord))) {
			return bot.functions.error(interaction, "Ваше название содержит запрещённые слова!");
		}

		const newChannel = await editChannel(interaction, channel.id, { name: newName });
		if (!newChannel) return;

		if (newChannel.code === 50035) {
			return bot.functions.error(interaction, `**${newName}** Не может быть установлено как новое название приватки!`);
		}

		return bot.functions.success(interaction, `Вы переименовали приватку на **${newChannel.name}**!`);
	}

	if (commandName === "limit") {
		if (!interaction.isModalSubmit()) {
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`voiceRooms:${commandName}`)
					.setTitle("Введите новый лимит участников в приватке")
					.addComponents({
						type: 1,
						components: [
							new TextInputBuilder()
								.setCustomId("limit")
								.setMaxLength(2)
								.setRequired(true)
								.setStyle(TextInputStyle.Short)
								.setLabel("Лимит участников")
								.setPlaceholder("15"),
						],
					}),
			);
		}

		await interaction.deferReply({ ephemeral: true });

		const newLimit = interaction.fields.getTextInputValue("limit").trim();

		const newChannel = await editChannel(interaction, channel.id, { user_limit: newLimit });
		if (!newChannel) return;

		if (newChannel.code === 50035) {
			return bot.functions.error(interaction, "Лимит участников должен быть числом от **0** до **99**!");
		}

		return bot.functions.success(
			interaction,
			`Вы установили новый лимит участников в приватке **${newChannel.name}** - **${newChannel.user_limit}**.`,
		);
	}

	if (commandName === "privacy") {
		const embed = new Embed().setTitle("Настройки приватки");

		if (!args.length) {
			const canConnect = everyonePermissions(channel).has(PermissionFlagsBits.Connect);
			const canView = everyonePermissions(channel).has(PermissionFlagsBits.ViewChannel);
			const canSend = everyonePermissions(channel).has(PermissionFlagsBits.SendMessages);

			return interaction.reply({
				ephemeral: true,
				embeds: [
					embed.setDescription(`
${canConnect ? "✅" : "❌"} Участники **${canConnect ? "могут" : "не могут"}** подключаться к приватке
${canView ? "✅" : "❌"} Участники **${canView ? "могут" : "не могут"}** видеть приватку
${canSend ? "✅" : "❌"} Участники **${canSend ? "могут" : "не могут"}** писать в чат приватки`),
				],
				components: [
					{
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${commandName}:Connect`)
								.setMaxValues(1)
								.setPlaceholder("Подключение")
								.addOptions(
									{ label: "Участники могут подключаться", value: "1", emoji: { name: "✅" } },
									{ label: "Участники не могут подключаться", value: "0", emoji: { name: "❌" } },
								),
						],
					},
					{
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${commandName}:ViewChannel`)
								.setMaxValues(1)
								.setPlaceholder("Видимость")
								.addOptions(
									{ label: "Участники могут видеть приватку", value: "1", emoji: { name: "✅" } },
									{ label: "Участники не могут видеть приватку", value: "0", emoji: { name: "❌" } },
								),
						],
					},
					{
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${commandName}:SendMessages`)
								.setMaxValues(1)
								.setPlaceholder("Чат")
								.addOptions(
									{ label: "Участники могут писать в чат приватки", value: "1", emoji: { name: "✅" } },
									{ label: "Участники не могут писать в чат приватки", value: "0", emoji: { name: "❌" } },
								),
						],
					},
				],
			});
		}

		await modifyChannelPermissions(channel, {
			[args[0]]: interaction.values[0] === "1",
		});

		const canConnect = everyonePermissions(channel).has(PermissionFlagsBits.Connect);
		const canView = everyonePermissions(channel).has(PermissionFlagsBits.ViewChannel);
		const canSend = everyonePermissions(channel).has(PermissionFlagsBits.SendMessages);
		return interaction.update({
			embeds: [
				embed.setDescription(`
${canConnect ? "✅" : "❌"} Участники **${canConnect ? "могут" : "не могут"}** подключаться к приватке
${canView ? "✅" : "❌"} Участники **${canView ? "могут" : "не могут"}** видеть приватку
${canSend ? "✅" : "❌"} Участники **${canSend ? "могут" : "не могут"}** писать в чат приватки`),
			],
		});
	}

	if (commandName === "members") {
		const actionType = args.shift();
		if (!actionType) {
			return interaction.reply({
				ephemeral: true,
				content: "Выберите действие",
				components: [
					{
						type: 1,
						components: [
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${commandName}:ban`)
								.setStyle(ButtonStyle.Danger)
								.setLabel("Бан"),
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${commandName}:unban`)
								.setStyle(ButtonStyle.Success)
								.setLabel("Разбан"),
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${commandName}:kick`)
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Кик"),
						],
					},
					{
						type: 1,
						components: [
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${commandName}:mute`)
								.setStyle(ButtonStyle.Danger)
								.setLabel("Мут"),
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${commandName}:unmute`)
								.setStyle(ButtonStyle.Success)
								.setLabel("Размут"),
						],
					},
				],
			});
		}

		// names: ["которых вы хотите %", "участник был %", "Среди % участников приватки"],
		// allMembers: Выбор всех участников сервера
		// permission: Необходимое право для этого действия
		const action = {
			kick: { names: ["выгнать", "изгнан", " "] },
			ban: { names: ["забанить", "забанен", " "], allMembers: true, removePermission: "Connect" },
			unban: { names: ["разбанить", "разбанен", " забаненных "], addPermission: "Connect" },
			mute: { names: ["замутить", "замучен", " "], allMembers: true, removePermission: "Speak" },
			unmute: { names: ["размутить", "размучен", " замученных "], addPermission: "Speak" },
		}[actionType];

		await interaction.deferUpdate();

		// Может быть all / permission
		const membersType = args.shift();
		if (!membersType) {
			const components = [];

			// Первый список участников. Либо фильтр по праву, либо участники приватки
			let firstMembersList;
			if (action.addPermission) {
				firstMembersList = await Promise.all(
					channel.permissionOverwrites.cache
						.filter(
							(permission) =>
								permission.id !== interaction.user.id &&
								permission.type === OverwriteType.Member &&
								permission.deny.has(PermissionsBitField.Flags[action.addPermission]),
						)
						.map((permission) => interaction.guild.members.fetch(permission.id)),
				);
			} else firstMembersList = channel.members.filter((member) => member.id !== interaction.user.id).toJSON();

			components.push(
				..._.chunk(firstMembersList, 25).map((members, index) => {
					return {
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${commandName}:${actionType}:permission:${index}`)
								.setMaxValues(members.length)
								.setPlaceholder(`Среди${action.names[2]}участников приватки ${index * 25 + 1}-${index * 25 + 25}`)
								.setOptions(
									...members.map((member) => {
										return { label: member.displayName, value: member.id };
									}),
								),
						],
					};
				}),
			);

			// Второй список участников. Поиск по всем участникам сервера.
			if (action.allMembers) {
				components.push({
					type: 1,
					components: [
						new UserSelectMenuBuilder()
							.setCustomId(`voiceRooms:${commandName}:${actionType}:all`)
							.setMaxValues(25)
							.setPlaceholder("Среди всех (впишите никнейм)"),
					],
				});
			}

			if (!components.length) {
				return bot.functions.error(interaction, `В Вашей приватке нет${action.names[2]}участников!`);
			}

			return interaction.editReply({
				content: `Выберите участников, которых вы хотите ${action.names[0]}`,
				components,
			});
		}

		const members =
			membersType === "all"
				? interaction.members.toJSON().filter((member) => member.id !== interaction.user.id)
				: interaction.values.map((id) => interaction.guild.members.cache.get(id)).filter((m) => m);

		if (!members.length) {
			return bot.functions.error(interaction, "Похоже, что выбранные участники вышли с сервера!");
		}

		if (!members.filter((member) => member.id !== interaction.user.id).length) {
			return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!");
		}

		if (action.removePermission || action.addPermission) {
			const newPerms = {};
			if (action.removePermission) newPerms[action.removePermission] = false;
			if (action.addPermission) newPerms[action.addPermission] = true;

			await modifyChannelPermissions(
				channel,
				newPerms,
				members.map((member) => member.id),
			);

			await bot.database.voiceChannels.update({
				where: { id: cacheChannel.id },
				data: {
					perms: {
						set: channel.permissionOverwrites.cache
							.filter((permission) => permission.type === OverwriteType.Member)
							.toJSON()
							.map((data) => {
								return {
									...data,
									allow: BigInt(data.allow.bitfield),
									deny: BigInt(data.deny.bitfield),
								};
							}),
					},
				},
			});
		}

		await interaction.editReply({
			content: members.map((member) => `${member} был **${action.names[1]}**!`).join("\n"),
			components: [],
		});

		if (actionType === "ban" || actionType === "kick") {
			return members.forEach((member) => {
				if (member.voice.channelId === channel.id) {
					member.voice.disconnect().catch(_.noop);
				}
			});
		}
		if (actionType === "mute") {
			return members.forEach((member) => {
				if (member.voice.channelId === channel.id) {
					member.voice.setChannel("690121104483811361").catch(_.noop); // Перемещение в АФК для обновления мута
					member.voice.setChannel(channel.id).catch(_.noop);
				}
			});
		}
	}
};

function everyonePermissions(channel) {
	return channel.permissionsFor(Object.keys(aresRoles.nameByRoleId)[0]);
}

async function modifyChannelPermissions(channel, newPerms, ids) {
	ids ||= Object.keys(aresRoles.nameByRoleId);

	const permissionOverwrites = channel.permissionOverwrites.cache;

	ids.forEach((id) => {
		const { allow, deny } = PermissionOverwrites.resolveOverwriteOptions(newPerms, permissionOverwrites.get(id));
		permissionOverwrites.set(id, {
			id,
			type: channel.guild.roles.cache.has(id) ? OverwriteType.Role : OverwriteType.Member,
			allow,
			deny,
		});
	});

	await channel.edit({ permissionOverwrites });
}

async function editChannel(interaction, channelId, newData, endpoint = "") {
	const response = await fetch(`https://discord.com/api/v10/channels/${channelId}${endpoint}`, {
		method: "PATCH",
		headers: { Authorization: `Bot ${bot.token}`, "User-Agent": "DiscordBot", "Content-Type": "application/json" },
		body: JSON.stringify(newData),
	}).then((resp) => resp.json());

	if (response.retry_after) {
		await bot.functions.error(
			interaction,
			`Вы сможете изменить приватку только **<t:${parseInt((Date.now() + response.retry_after * 1000) / 1000)}:R>**!`,
			{ embedOptions: { title: ":x: Тайм-аут!" } },
		);

		return false;
	}

	return response;
}
