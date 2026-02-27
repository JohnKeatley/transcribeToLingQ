const nowMs = () => {
    return Number(process.hrtime.bigint()) / 1e6;
}

module.exports = { nowMs }