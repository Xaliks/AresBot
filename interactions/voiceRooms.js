const {
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	StringSelectMenuBuilder,
	PermissionFlagsBits,
	UserSelectMenuBuilder,
	escapeMarkdown,
	OverwriteType,
	ButtonBuilder,
	ButtonStyle,
	PermissionsBitField,
	PermissionOverwrites,
} = require("discord.js");
const { fetch } = require("undici");
const _ = require("lodash");
const Embed = require("../system/structures/Embed");
const emojis = require("../data/emojis.json");

module.exports = async (interaction) => {
	const [, type, ...args] = interaction.customId.split(":");

	const commandName = args.shift();

	if (
		interaction.member.voice.channel?.parentId !== process.env.VoiceRoomCategoryId ||
		interaction.member.voice.channelId === process.env.VoiceRoomCreateChannelId ||
		!bot.cache.voiceChannels.has(interaction.member.voice.channelId)
	) {
		return bot.functions.error(interaction, "Вы должны находиться в приватке!", { messageOptions: { ephemeral: true } });
	}

	const cacheChannel = bot.cache.voiceChannels.get(interaction.member.voice.channelId);

	if (commandName === "owner") {
		return interaction.reply({
			ephemeral: true,
			content: "Что вы хотите сделать?",
			components: [
				{
					type: 1,
					components: [
						new ButtonBuilder()
							.setCustomId(`voiceRooms:${type}:transferOwner`)
							.setStyle(ButtonStyle.Secondary)
							.setLabel("Передать права"),
						new ButtonBuilder()
							.setCustomId(`voiceRooms:${type}:vip:getOwner`)
							.setStyle(ButtonStyle.Primary)
							.setLabel("Забрать права"),
					],
				},
			],
		});
	}

	if (cacheChannel.ownerId !== interaction.user.id && args[0] !== "getOwner") {
		return bot.functions.error(interaction, "Вы не владелец приватки!", { messageOptions: { ephemeral: true } });
	}

	if (commandName === "transferOwner") {
		const inVoiceMembers = interaction.member.voice.channel.members.filter((member) => member.id !== interaction.user.id);

		const [membersType] = args;

		if (!membersType) {
			return interaction.update({
				content: `⚠ **ВНИМАНИЕ! Передача прав на приватку полностью забирает их у вас!**

Пожалуйста, выберите участника, которому вы хотите передать права на приватку.

Если участника нет в вашей приватке, воспользуйтесь поиском среди всех участников сервера.`,
				components: _.chunk(inVoiceMembers.toJSON(), 25)
					.map((members, index) => {
						return {
							type: 1,
							components: [
								new StringSelectMenuBuilder()
									.setCustomId(`voiceRooms:${type}:${commandName}:select`)
									.setMaxValues(1)
									.setPlaceholder(`Среди участников приватки (№${index + 1})`)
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
									.setCustomId(`voiceRooms:${type}:${commandName}:all`)
									.setMaxValues(1)
									.setPlaceholder("Среди всех (впишите никнейм)"),
							],
						},
					]),
			});
		}

		const member =
			membersType === "all" ? interaction.members.first() : interaction.guild.members.resolve(interaction.values[0]);

		if (!member) {
			return bot.functions.error(
				interaction,
				"Что-то произошло, и я не смог найти участника! Похоже, что участник вышел с сервера.",
				{
					messageOptions: { ephemeral: true },
				},
			);
		}

		await interaction.update({
			content: `Вы передали права на приватку участнику ${member}!`,
			components: [],
		});

		return bot.database.voiceChannels.update({
			where: { id: cacheChannel.id },
			data: { ownerId: member.id },
		});
	}

	if (commandName === "name") {
		let newName = interaction.fields?.getTextInputValue("name") || args[0];

		if (!newName) {
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`voiceRooms:${type}:${commandName}`)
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
		newName = newName.trim();

		if (bot.config.bannedWords.some((bannedWord) => newName.includes(bannedWord))) {
			return bot.functions.error(interaction, "Ваше название содержит запрещённые слова!", {
				messageOptions: { ephemeral: true },
			});
		}

		const newChannel = await editChannel(interaction, { name: newName });
		if (!newChannel) return;

		if (newChannel.code === 50035) {
			return bot.functions.error(
				interaction,
				`**\` ${newName} \`** Не может быть установлено как новое название канала!`,
				{
					messageOptions: { ephemeral: true },
				},
			);
		}

		return bot.functions.success(
			interaction,
			`Вы переименовали приватку на ${emojis.channel_voice}\`${newChannel.name}\`!`,
			{
				messageOptions: { ephemeral: true },
			},
		);
	}

	if (commandName === "limit") {
		const newLimit = interaction.fields?.getTextInputValue("limit") || args[0];

		if (!newLimit) {
			return interaction.showModal(
				new ModalBuilder()
					.setCustomId(`voiceRooms:${type}:${commandName}`)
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
		const newChannel = await editChannel(interaction, { user_limit: newLimit.trim() });
		if (!newChannel) return;

		if (newChannel.code === 50035) {
			return bot.functions.error(interaction, "Лимит участников должен быть числом от **0** до **99**!", {
				messageOptions: { ephemeral: true },
			});
		}

		return bot.functions.success(
			interaction,
			`Вы установили новый лимит участников в приватке ${emojis.channel_voice}\`${newChannel.name}\` - ${emojis.members}\`${newChannel.user_limit}\`!`,
			{
				messageOptions: { ephemeral: true },
			},
		);
	}

	if (commandName === "privacy") {
		let canConnect = interaction.member.voice.channel
			.permissionsFor(interaction.guild.id)
			.has(PermissionFlagsBits.Connect);
		let canView = interaction.member.voice.channel
			.permissionsFor(interaction.guild.id)
			.has(PermissionFlagsBits.ViewChannel);
		let canSend = interaction.member.voice.channel
			.permissionsFor(interaction.guild.id)
			.has(PermissionFlagsBits.SendMessages);

		if (!args.length) {
			return interaction.reply({
				ephemeral: true,
				embeds: [
					new Embed().setTitle("Настройки приватки").setDescription(`
${canConnect ? "✅" : "❌"} Участники **${canConnect ? "могут" : "не могут"}** подключаться к приватке
${canView ? "✅" : "❌"} Участники **${canView ? "могут" : "не могут"}** видеть приватку
${canSend ? "✅" : "❌"} Участники **${canSend ? "могут" : "не могут"}** писать в чат приватки`),
				],
				components: [
					{
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}:connect`)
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
								.setCustomId(`voiceRooms:${type}:${commandName}:view`)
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
								.setCustomId(`voiceRooms:${type}:${commandName}:chat`)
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

		const permission = interaction.values[0] === "1";

		canView = args[0] === "view" ? permission : canView;
		canConnect = args[0] === "connect" ? permission : canConnect;
		canSend = args[0] === "chat" ? permission : canSend;

		await interaction.update({
			embeds: [
				new Embed().setTitle("Настройки приватки").setDescription(`
${canConnect ? "✅" : "❌"} Участники **${canConnect ? "могут" : "не могут"}** подключаться к приватке
${canView ? "✅" : "❌"} Участники **${canView ? "могут" : "не могут"}** видеть приватку
${canSend ? "✅" : "❌"} Участники **${canSend ? "могут" : "не могут"}** писать в чат приватки`),
			],
		});

		return interaction.member.voice.channel.permissionOverwrites
			.edit(interaction.guild.id, {
				ViewChannel: canView,
				Connect: canConnect,
				SendMessages: canSend,
			})
			.then((newChannel) =>
				bot.database.voiceChannels.update({
					where: { id: cacheChannel.id },
					data: {
						perms: {
							set: newChannel.permissionOverwrites.cache.toJSON().map((data) => {
								return {
									...data,
									allow: BigInt(data.allow.bitfield),
									deny: BigInt(data.deny.bitfield),
								};
							}),
						},
					},
				}),
			);
	}

	if (commandName === "ban") {
		const [actionType, membersType] = args;
		if (!actionType) {
			return interaction.reply({
				ephemeral: true,
				content: "Что вы хотите сделать?",
				components: [
					{
						type: 1,
						components: [
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}:ban`)
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Забанить"),
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}:unban`)
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Разбанить"),
						],
					},
				],
			});
		}

		const isBan = actionType === "ban";

		if (!membersType) {
			const inVoiceMembers = interaction.member.voice.channel.members.filter(
				(member) => member.id !== interaction.user.id,
			);

			const bannedVoiceMembers = await Promise.all(
				interaction.member.voice.channel.permissionOverwrites.cache
					.filter(
						(permission) =>
							permission.id !== interaction.user.id &&
							permission.type === OverwriteType.Member &&
							permission.deny.has(PermissionsBitField.Flags.Connect),
					)
					.map((permission) => interaction.guild.members.fetch(permission.id)),
			);

			return interaction.update({
				content: `Пожалуйста, выберите участника, которого вы хотите **${isBan ? "забанить" : "разбанить"}**.

Если участника нет в вашей приватке, воспользуйтесь поиском среди всех участников сервера.`,
				components: _.chunk(isBan ? inVoiceMembers.toJSON() : bannedVoiceMembers, 25)
					.map((members, index) => {
						return {
							type: 1,
							components: [
								new StringSelectMenuBuilder()
									.setCustomId(`voiceRooms:${type}:${commandName}:${actionType}:select:${index}`)
									.setMaxValues(members.length)
									.setPlaceholder(
										isBan ? `Среди участников приватки (№${index + 1})` : `Среди забаненных участников (№${index + 1})`,
									)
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
									.setCustomId(`voiceRooms:${type}:${commandName}:${actionType}:all`)
									.setMaxValues(25)
									.setPlaceholder("Среди всех (впишите никнейм)"),
							],
						},
					]),
			});
		}

		const members = await Promise.all(
			membersType === "all"
				? interaction.members.toJSON().filter((member) => member.id !== interaction.user.id)
				: interaction.values.map((id) => interaction.guild.members.fetch(id)),
		);

		if (!members.length) {
			return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!", {
				messageOptions: { ephemeral: true },
			});
		}

		const permissions = interaction.member.voice.channel.permissionOverwrites.cache;
		const response = { content: "", components: [] };

		response.content += members
			.map((member) => {
				const { allow, deny } = PermissionOverwrites.resolveOverwriteOptions(
					{ Connect: !isBan, SendMessages: !isBan },
					permissions.get(member.id),
				);

				permissions.set(member.id, { id: member.id, type: 1, allow, deny });

				return `${member} был **${isBan ? "забанен" : "разбанен"}**!`;
			})
			.join("\n");

		await interaction.update(response);

		await interaction.member.voice.channel.permissionOverwrites.set(permissions).then((newChannel) =>
			bot.database.voiceChannels.update({
				where: { id: cacheChannel.id },
				data: {
					perms: {
						set: newChannel.permissionOverwrites.cache.toJSON().map((data) => {
							return {
								...data,
								allow: BigInt(data.allow.bitfield),
								deny: BigInt(data.deny.bitfield),
							};
						}),
					},
				},
			}),
		);

		return members.forEach((member) => {
			if (isBan && member.voice.channelId === cacheChannel.id) {
				member.voice.disconnect().catch(_.noop);
			}
		});
	}

	if (commandName === "mute") {
		const [actionType, membersType] = args;
		if (!actionType) {
			return interaction.reply({
				ephemeral: true,
				content: "Что вы хотите сделать?",
				components: [
					{
						type: 1,
						components: [
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}:mute`)
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Замутить"),
							new ButtonBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}:unmute`)
								.setStyle(ButtonStyle.Secondary)
								.setLabel("Размутить"),
						],
					},
				],
			});
		}

		const isMute = actionType === "mute";

		if (!membersType) {
			const inVoiceMembers = interaction.member.voice.channel.members.filter(
				(member) => member.id !== interaction.user.id,
			);
			const mutedVoiceMembers = await Promise.all(
				interaction.member.voice.channel.permissionOverwrites.cache
					.filter(
						(permission) =>
							permission.id !== interaction.user.id &&
							permission.type === OverwriteType.Member &&
							permission.deny.has(PermissionsBitField.Flags.Speak),
					)
					.map((permission) => interaction.guild.members.fetch(permission.id)),
			);

			return interaction.update({
				content: `Пожалуйста, выберите участника, которого вы хотите **${isMute ? "замутить" : "размутить"}**.

Если участника нет в вашей приватке, воспользуйтесь поиском среди всех участников сервера.`,
				components: _.chunk(isMute ? inVoiceMembers.toJSON() : mutedVoiceMembers, 25)
					.map((members, index) => {
						return {
							type: 1,
							components: [
								new StringSelectMenuBuilder()
									.setCustomId(`voiceRooms:${type}:${commandName}:${actionType}:select`)
									.setMaxValues(members.length)
									.setPlaceholder(
										isMute ? `Среди участников приватки (№${index + 1})` : `Среди замученных участников (№${index + 1})`,
									)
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
									.setCustomId(`voiceRooms:${type}:${commandName}:${actionType}:all`)
									.setMaxValues(25)
									.setPlaceholder("Среди всех (впишите никнейм)"),
							],
						},
					]),
			});
		}

		const members = await Promise.all(
			membersType === "all"
				? interaction.members.toJSON().filter((member) => member.id !== interaction.user.id)
				: interaction.values.map((id) => interaction.guild.members.fetch(id)),
		);

		if (!members.length) {
			return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!", {
				messageOptions: { ephemeral: true },
			});
		}

		const permissions = interaction.member.voice.channel.permissionOverwrites.cache;
		const response = { content: "", components: [] };

		response.content += members
			.map((member) => {
				const { allow, deny } = PermissionOverwrites.resolveOverwriteOptions(
					{ Speak: !isMute },
					permissions.get(member.id),
				);

				permissions.set(member.id, { id: member.id, type: 1, allow, deny });

				return `${member} был **${isMute ? "замучен" : "размучен"}**!`;
			})
			.join("\n");

		await interaction.update(response);

		await interaction.member.voice.channel.permissionOverwrites.set(permissions).then((newChannel) =>
			bot.database.voiceChannels.update({
				where: { id: cacheChannel.id },
				data: {
					perms: {
						set: newChannel.permissionOverwrites.cache.toJSON().map((data) => {
							return {
								...data,
								allow: BigInt(data.allow.bitfield),
								deny: BigInt(data.deny.bitfield),
							};
						}),
					},
				},
			}),
		);

		return members.forEach((member) => {
			if (member.voice.channelId === cacheChannel.id) {
				member.voice.setChannel("681166653052289065").catch(_.noop); // Перемещение в АФК для обновления мута
				member.voice.setChannel(cacheChannel.id).catch(_.noop);
			}
		});
	}

	if (commandName === "kick") {
		const voiceMembers = interaction.member.voice.channel.members.filter((member) => member.id !== interaction.user.id);
		if (!voiceMembers.size) {
			return bot.functions.error(interaction, "У вас нет участников в приватке!", {
				messageOptions: { ephemeral: true },
			});
		}

		const id = interaction.values?.[0];
		if (!id) {
			const components = _.chunk(voiceMembers.toJSON(), 25);

			return interaction.reply({
				ephemeral: true,
				content: "Пожалуйста, выберите участника, которого вы хотите выгнать.",
				components: components.map((members, index) => {
					return {
						type: 1,
						components: [
							new StringSelectMenuBuilder()
								.setCustomId(`voiceRooms:${type}:${commandName}`)
								.setMaxValues(1)
								.setPlaceholder(`Список участников приватки №${index + 1}`)
								.setOptions(
									...members.map((member) => {
										return { label: member.user.username, value: member.id };
									}),
								),
						],
					};
				}),
			});
		}

		const member = voiceMembers.get(id);
		if (!member) {
			return bot.functions.error(interaction, "Этого участника больше нет в вашей приватке!", {
				messageOptions: { ephemeral: true },
			});
		}

		await interaction.update({
			content: `${member} / **${escapeMarkdown(member.user.username)}** был изгнан из вашей приватки!`,
			components: [],
		});

		return member.voice.disconnect().catch(_.noop);
	}

	if (commandName === "vip") {
		const vipCommandName = args.shift();

		if (vipCommandName === "chatClear") {
			let deleteCount = interaction.fields?.getTextInputValue("deleteCount") || args[0];

			if (!deleteCount) {
				return interaction.showModal(
					new ModalBuilder()
						.setCustomId(`voiceRooms:${type}:${commandName}:${vipCommandName}`)
						.setTitle("Введите количество удаляемых сообщений")
						.addComponents({
							type: 1,
							components: [
								new TextInputBuilder()
									.setCustomId("deleteCount")
									.setMaxLength(3)
									.setRequired(true)
									.setStyle(TextInputStyle.Short)
									.setLabel("Число сообщений")
									.setPlaceholder("169"),
							],
						}),
				);
			}

			await interaction.deferReply({ ephemeral: true });

			deleteCount = parseInt(deleteCount);
			if (!deleteCount) {
				return bot.functions.error(interaction, "Количество сообщений должно быть числом!", {
					messageOptions: { ephemeral: true },
				});
			}

			if (deleteCount > 100) {
				return bot.functions.error(interaction, "Число удаляемых сообщений не должно быть больше `100`!", {
					messageOptions: { ephemeral: true },
				});
			}

			await interaction.member.voice.channel.bulkDelete(deleteCount, true);

			return interaction.editReply({
				content: `Было успешно удалено ${deleteCount} сообщений!`,
			});
		}

		if (vipCommandName === "chatMute") {
			const [actionType, membersType] = args;
			if (!actionType) {
				return interaction.reply({
					ephemeral: true,
					content: "Что вы хотите сделать?",
					components: [
						{
							type: 1,
							components: [
								new ButtonBuilder()
									.setCustomId(`voiceRooms:${type}:${commandName}:${vipCommandName}:mute`)
									.setStyle(ButtonStyle.Secondary)
									.setLabel("Замутить"),
								new ButtonBuilder()
									.setCustomId(`voiceRooms:${type}:${commandName}:${vipCommandName}:unmute`)
									.setStyle(ButtonStyle.Secondary)
									.setLabel("Размутить"),
							],
						},
					],
				});
			}

			const isMute = actionType === "mute";

			if (!membersType) {
				const inVoiceMembers = interaction.member.voice.channel.members.filter(
					(member) => member.id !== interaction.user.id,
				);
				const mutedVoiceMembers = await Promise.all(
					interaction.member.voice.channel.permissionOverwrites.cache
						.filter(
							(permission) =>
								permission.id !== interaction.user.id &&
								permission.type === OverwriteType.Member &&
								permission.deny.has(PermissionsBitField.Flags.SendMessages),
						)
						.map((permission) => interaction.guild.members.fetch(permission.id)),
				);

				return interaction.update({
					content: `Пожалуйста, выберите участника, которого вы хотите **${isMute ? "замутить" : "размутить"} в чате**.

Если участника нет в вашей приватке, воспользуйтесь поиском среди всех участников сервера.`,
					components: _.chunk(isMute ? inVoiceMembers.toJSON() : mutedVoiceMembers, 25)
						.map((members, index) => {
							return {
								type: 1,
								components: [
									new StringSelectMenuBuilder()
										.setCustomId(`voiceRooms:${type}:${commandName}:${vipCommandName}:${actionType}:select`)
										.setMaxValues(members.length)
										.setPlaceholder(
											isMute ? `Среди участников приватки (№${index + 1})` : `Среди замученных участников (№${index + 1})`,
										)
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
										.setCustomId(`voiceRooms:${type}:${commandName}:${vipCommandName}:${actionType}:all`)
										.setMaxValues(25)
										.setPlaceholder("Среди всех (впишите никнейм)"),
								],
							},
						]),
				});
			}

			const members = await Promise.all(
				membersType === "all"
					? interaction.members.toJSON().filter((member) => member.id !== interaction.user.id)
					: interaction.values.map((id) => interaction.guild.members.fetch(id)),
			);

			if (!members.length) {
				return bot.functions.error(interaction, "Вы не можете сделать это действие с собой!", {
					messageOptions: { ephemeral: true },
				});
			}

			const permissions = interaction.member.voice.channel.permissionOverwrites.cache;
			const response = { content: "", components: [] };

			response.content += members
				.map((member) => {
					const { allow, deny } = PermissionOverwrites.resolveOverwriteOptions(
						{ SendMessages: !isMute },
						permissions.get(member.id),
					);

					permissions.set(member.id, { id: member.id, type: 1, allow, deny });

					return `${member} был **${isMute ? "замучен" : "размучен"} в чате**!`;
				})
				.join("\n");

			await interaction.update(response);

			return interaction.member.voice.channel.permissionOverwrites.set(permissions).then((newChannel) =>
				bot.database.voiceChannels.update({
					where: { id: cacheChannel.id },
					data: {
						perms: {
							set: newChannel.permissionOverwrites.cache.toJSON().map((data) => {
								return {
									...data,
									allow: BigInt(data.allow.bitfield),
									deny: BigInt(data.deny.bitfield),
								};
							}),
						},
					},
				}),
			);
		}

		if (vipCommandName === "getOwner") {
			if (cacheChannel.ownerId === interaction.user.id) {
				return bot.functions.error(interaction, "Вы уже владелец приватки!", { messageOptions: { ephemeral: true } });
			}

			if (interaction.member.voice.channel.members.has(cacheChannel.ownerId)) {
				return bot.functions.error(interaction, "Владелец приватки находится в канале!", {
					messageOptions: { ephemeral: true },
				});
			}

			await interaction.update({
				content: "Теперь вы владелец приватки!",
				components: [],
			});

			return bot.database.voiceChannels.update({
				where: { id: cacheChannel.id },
				data: { ownerId: interaction.user.id },
			});
		}
	}
};

async function editChannel(interaction, newData, endpoint = "") {
	const response = await fetch(`https://discord.com/api/v10/channels/${interaction.member.voice.channelId}${endpoint}`, {
		method: "PATCH",
		headers: { Authorization: `Bot ${bot.token}`, "User-Agent": "DiscordBot", "Content-Type": "application/json" },
		body: JSON.stringify(newData),
	}).then((resp) => resp.json());

	if (response.retry_after) {
		await bot.functions.error(
			interaction,
			`Вы сможете изменить приватку только **<t:${parseInt((Date.now() + response.retry_after * 1000) / 1000)}:R>**!`,
			{
				messageOptions: { ephemeral: true },
				embedOptions: { title: "Тайм-аут!" },
			},
		);

		return false;
	}

	return response;
}
