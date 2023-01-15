const MAX_TIMEOUT_TIME = 2147483647;

function _setTimeout(func, ms) {
	if (ms > MAX_TIMEOUT_TIME) {
		return setTimeout(() => _setTimeout(func, ms - MAX_TIMEOUT_TIME), MAX_TIMEOUT_TIME);
	}

	return setTimeout(func, ms);
}

module.exports = _setTimeout;
