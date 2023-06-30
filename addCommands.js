// dotenv. Thx ShadowPlay#6072
// eslint-disable-next-line prettier/prettier
require("node:fs").readFileSync("./.env").toString().split("\n").map(str => str.replace(/((?<!\\)#.*)|(?<!\\)\\/g, "")).filter(x => x[0] && x[1]).map(arr => [arr.split("=")[0], arr.split("=").slice(1).join("=")].map(val => val.endsWith("\r") ? val.slice(0, -1) : val).map(val => val.trim()).map(val => (val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'")) ? val.slice(1, -1) : val)).map(([key, value]) => process.env[key] = value);

const { REST, Routes, SlashCommandBuilder, SlashCommandSubcommandBuilder } = require("discord.js");
const { readdirSync } = require("node:fs");
const Logger = require("./system/structures/Logger");
const { BotId } = require("./config");

const rest = new REST({ version: "10" }).setToken(process.env.BotToken);

const commands = [];
const subCommands = {};

for (const category of readdirSync("./commands")) {
	for (const file of readdirSync(`./commands/${category}`)) {
		const command = require(`./commands/${category}/${file}`);

		// Это Подкоманда?
		// Тогда добавляем ее во временный список с подкомандами
		if (command.command instanceof SlashCommandSubcommandBuilder) {
			const topCommand =
				subCommands[command.help.topCommandName] ||
				new SlashCommandBuilder()
					.setName(command.help.topCommandName)
					.setDefaultMemberPermissions(command.help.topCommandPermissions?.bitfield || null);

			Logger.log(
				`SLASH_COMMANDS / ${category} / ${topCommand.name}`,
				`Загружена команда ${Logger.color([36, 39])(command.command.name)}`,
			);

			topCommand.addSubcommand(command.command);
			subCommands[topCommand.name] = topCommand;
		}
		// Это обычная команда?
		else if (command.command instanceof SlashCommandBuilder) {
			commands.push(command.command);

			Logger.log(`SLASH_COMMANDS / ${category}`, `Загружена команда ${Logger.color([36, 39])(command.command.name)}`);
		}
	}
}

// Загрузка команд с подкомандами
for (const subCommandName in subCommands) {
	const command = subCommands[subCommandName];

	commands.push(command.setDescription(String(command.options.length)));
}

rest
	.put(Routes.applicationCommands(BotId), { body: commands })
	.then(async (data) => {
		Logger.log("SLASH_COMMANDS", `Успешно загружено ${Logger.color([36, 39])(data.length)} команд!`);
	})
	.catch((error) => {
		Logger.error("SLASH_COMMANDS", error);
	});
