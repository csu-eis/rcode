const fs = require("node:fs");

const tag = process.env.GITHUB_REF_NAME;
const match = /^v(20\d\d)(0[1-9]|1[012])(0[1-9]|[12]\d|3[01])\.([1-9]\d{0,2})\.(0|[1-9]\d?)$/.exec(
  tag,
);
if (!match) throw new Error("Expected vYYYYMMDD.N.P (build 1-999, patch 0-99)");
const [, year, month, day, build, patch] = match;
const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
if (date.getUTCDate() !== Number(day)) throw new Error("Invalid release date");
const days = (date.getTime() - Date.UTC(2020, 0, 1)) / 86400000;
const versionCode = days * 100000 + Number(build) * 100 + Number(patch);
if (versionCode < 1 || versionCode > 2100000000)
  throw new Error("Android version code out of range");
fs.appendFileSync(
  process.env.GITHUB_ENV,
  `APP_VERSION=${tag.slice(1)}\nT3CODE_MOBILE_VERSION=${tag.slice(1)}\nRCODE_ANDROID_VERSION_CODE=${versionCode}\n`,
);
