const path = require("path");
const rcedit = require("rcedit");

module.exports = async (context) => {
  if (process.platform !== "win32") return;
  const exeName = `${context.packager.appInfo.productFilename}.exe`;
  const exePath = path.join(context.appOutDir, exeName);
  const iconPath = path.join(context.packager.projectDir, "icon", "app.ico");
  await rcedit(exePath, { icon: iconPath });
};
