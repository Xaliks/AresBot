const { fetch } = require("undici");
const _ = require("lodash");
const aresRoles = require("../../data/aresRoles");

module.exports = async (member, nickname, role) => {
	if (!role) {
		[role] = Object.keys(aresRoles.nameByRoleId);

		for (const roleId in aresRoles.productByRoleId) {
			const productId = aresRoles.productByRoleId[roleId];
			if (productId) {
				const data = await fetch(
					`https://site.aresmine.ru:8080/payments/price?user=${nickname}&productId=${productId}`,
				).then((data) => data.json());

				if (data.finalPrice === 0) {
					role = roleId;
				} else break;
			}
		}
	}

	const name = aresRoles.nameByRoleId[role];

	await bot.database.users.upsert({
		where: { id: member.id },
		update: {
			aresNickname: nickname,
			aresRole: name.toUpperCase(),
		},
		create: {
			id: member.id,
			aresNickname: nickname,
			aresRole: name.toUpperCase(),
		},
	});

	if (
		nickname !== member.nickname ||
		!_.isEqual(
			member._roles
				.filter((roleId) => !(roleId in aresRoles.nameByRoleId))
				.concat(role)
				.sort(),
			member._roles.sort(),
		)
	) {
		await member.edit({
			nick: nickname,
			roles: member._roles.filter((roleId) => !(roleId in aresRoles.nameByRoleId)).concat(role),
		});
	}

	return { roleId: role, name };
};
