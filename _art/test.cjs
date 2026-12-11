const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { render, planFamilies, systems } = require("./voxel.js");

function digest(frame) {
  return createHash("sha256").update(frame.data).digest("hex");
}

test("the title replays the same family and image independently of render order", () => {
  const title = "The Price of Precision";
  const first = render(title);
  render("Something else");
  assert.deepEqual(render(title), first);
  assert.deepEqual(render(title, first.name), first);
  assert.deepEqual(render("Café"), render("Cafe\u0301"));
  assert.throws(() => render(title, "unknown"), /Unknown system/);
});

test("consecutive posts avoid repeats without changing earlier assignments", () => {
  const requests = Array.from({ length: 60 }, (_, i) => ["Post " + i]);
  const families = planFamilies(requests);
  assert.deepEqual(planFamilies(requests.slice(0, 30)), families.slice(0, 30));
  assert.deepEqual(planFamilies(requests), families);
  for (let i = 1; i < families.length; i++) assert.notEqual(families[i], families[i - 1]);
});

test("the previous resolved family wins over a conflicting preference or identical seed", () => {
  const seed = "Repeated title";
  const first = render(seed).name;
  const [a, b, c] = planFamilies([[seed], [seed, first], [seed]]);
  assert.equal(a, first);
  assert.notEqual(b, first);
  assert.equal(c, first);
  assert.notEqual(planFamilies([[seed], [seed]])[1], first);
  assert.notEqual(planFamilies([[seed], [seed], ["Other", b]])[2], b);
});

test("all four passes contribute to the final image", () => {
  for (const family of systems) {
    const passes = [1, 2, 3, 4].map((pass) => digest(render("When a Wrong Model Agrees With Itself", family, pass)));
    assert.equal(new Set(passes).size, 4, family);
  }
});

test("sample covers are distinct, nonempty and stay inside the frame", () => {
  const hashes = new Set();
  const count = process.env.ART_STRESS ? 80 : 3;
  for (const family of systems) {
    for (let i = 0; i < count; i++) {
      const image = render("Proof " + i, family, 4, true);
      const { width, height, data } = image;
      let occupied = 0;
      for (let p = 0; p < width * height; p++) {
        if (data[p * 4 + 3] !== 255) continue;
        occupied++;
        const x = p % width,
          y = Math.floor(p / width);
        assert(x >= 10 && x < width - 10 && y >= 10 && y < height - 10, family);
      }
      assert(occupied > width * height * 0.1, family);
      hashes.add(digest(image));
    }
  }
  assert.equal(hashes.size, count * systems.length);
});
