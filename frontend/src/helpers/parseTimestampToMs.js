/**
 * Parses a timestamp string (e.g. "01:23:45") into milliseconds.
 * @param {string} timestamp - The timestamp string to parse.
 * @returns {number} The time in milliseconds.
 */
function parseTimestampToMs(timestamp) {
    if (typeof timestamp !== 'string') return NaN;

    // Match HH:MM:SS or MM:SS or SS
    const regex = /^(?:(\d+):)?(?:(\d{1,2}):)?(\d{1,2})$/;
    const match = timestamp.match(regex);

    if (!match) return NaN;

    const [, hours, minutes, seconds] = match.map(Number);

    const h = isNaN(hours) ? 0 : hours;
    const m = isNaN(minutes) ? 0 : minutes;
    const s = isNaN(seconds) ? 0 : seconds;

    return ((h * 3600 + m * 60 + s) * 1000);
}

export default parseTimestampToMs;