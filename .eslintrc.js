module.exports = {
	extends: ["@casper124578/eslint-config"],
	env: {
		node: true,
		es6: true,
	},
	parserOptions: {
		ecmaVersion: "latest",
		sourceType: "module",
	},
	globals: {
		bot: "writable",
	},
	rules: {
		"promise/catch-or-return": "off",
		"promise/no-nesting": "off",
		"no-eval": "off",
		"no-restricted-globals": "off",
		"capitalized-comments": "off",
		"no-unused-vars": "off",
		"no-extend-native": "off",
	},
};
