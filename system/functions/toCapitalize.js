module.exports = (text) => {
	text = text.toString();

	return text[0].toLocaleUpperCase() + text.slice(1);
};
