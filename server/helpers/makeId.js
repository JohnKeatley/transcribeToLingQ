const makeId = (prefix = "clip") => {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

module.exports = makeId;