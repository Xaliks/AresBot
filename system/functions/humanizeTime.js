module.exports = (ms, showHours = false) => {
	const seconds = Math.floor((ms / 1000) % 60);
	const minutes = Math.floor((ms / 1000 / 60) % 60);
	const hours = Math.floor(ms / 1000 / 60 / 60);

	return [...(hours || showHours ? [hours] : []), minutes, seconds]
		.map((t) => (t.toString().length === 1 ? `0${t}` : t))
		.join(":");
};
