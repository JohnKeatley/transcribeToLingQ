const parseOptionalNumber = (x) => {
  if (x === undefined || x === null || String(x).trim() === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}

module.exports = parseOptionalNumber;