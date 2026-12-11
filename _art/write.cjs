const { render, planFamilies } = require("./voxel.js");
const requests = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
if (process.argv.includes("--families")) {
  process.stdout.write(JSON.stringify(planFamilies(requests)));
  return;
}
// Render only uncached covers. The Jekyll plugin encodes the RGBA frames.
for (const [seed, family] of requests) {
  const { width, height, data } = render(seed, family, 4, true);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  process.stdout.write(header);
  process.stdout.write(data);
}
