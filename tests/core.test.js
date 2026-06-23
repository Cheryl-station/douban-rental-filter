const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../core.js");

test("parseTokens accepts Chinese and western separators", () => {
  assert.deepEqual(core.parseTokens("徐汇，静安 主卧、近地铁"), ["徐汇", "静安", "主卧", "近地铁"]);
});

test("matchesPost supports required, area, and excluded terms", () => {
  const post = { title: "徐汇主卧近地铁，可养猫，无中介", author: "房东本人" };
  assert.equal(core.matchesPost(post, {
    include: "主卧 可养猫",
    area: "静安 徐汇",
    exclude: "短租 隔断",
    includeMode: "all",
  }), true);
  assert.equal(core.matchesPost({ ...post, title: "徐汇主卧，中介房源" }, {
    include: "主卧",
    area: "徐汇",
    exclude: "中介",
    includeMode: "all",
  }), false);
});

test("matchesPost supports any keyword mode", () => {
  const post = { title: "静安整租一居室", author: "" };
  assert.equal(core.matchesPost(post, {
    include: "主卧 整租",
    area: "静安",
    exclude: "",
    includeMode: "any",
  }), true);
});

test("matchesPost searches hydrated topic details", () => {
  const post = {
    title: "个人转租，通勤方便",
    author: "",
    details: {
      text: "房子在徐汇区，近9号线，整租一居室，月租5200元。",
      price: 5200,
      layout: "一居室",
      subway: "9号线",
      areas: ["徐汇区"],
    },
  };
  assert.equal(core.matchesPost(post, {
    include: "整租 一居室",
    area: "徐汇",
    exclude: "中介",
    includeMode: "all",
    budgetMax: 5500,
  }), true);
  assert.equal(core.matchesPost(post, {
    include: "整租",
    area: "徐汇",
    exclude: "",
    includeMode: "all",
    budgetMax: 5000,
  }), false);
});

test("excluding 中介 keeps explicitly non-agent listings", () => {
  const baseFilters = {
    include: "主卧",
    area: "徐汇",
    exclude: "中介",
    includeMode: "all",
  };
  assert.equal(core.matchesPost({ title: "徐汇主卧，房东直租，无中介", author: "" }, baseFilters), true);
  assert.equal(core.matchesPost({ title: "徐汇主卧，中介勿扰，中介房源", author: "" }, baseFilters), false);
});

test("parseDoubanTime infers previous year around new year", () => {
  const parsed = core.parseDoubanTime("12-31 23:20", new Date("2026-01-02T08:00:00+08:00"));
  assert.equal(parsed.getFullYear(), 2025);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 31);
});

test("parseDoubanTime handles relative labels", () => {
  const now = new Date("2026-06-22T12:00:00+08:00");
  assert.equal(core.parseDoubanTime("30分钟前", now).getTime(), now.getTime() - 30 * 60_000);
  assert.equal(core.parseDoubanTime("昨天 10:20", now).getDate(), 21);
});

test("buildDiscussionUrl targets the requested page", () => {
  assert.equal(
    core.buildDiscussionUrl("https://www.douban.com/group/shanghaizufang/", 2),
    "https://www.douban.com/group/shanghaizufang/discussion?start=50"
  );
});

test("sortNewest and dedupePosts retain newest unique topics", () => {
  const posts = [
    { url: "https://example.com/1", activityAt: new Date("2026-06-20") },
    { url: "https://example.com/2", activityAt: new Date("2026-06-22") },
    { url: "https://example.com/1", activityAt: new Date("2026-06-21") },
  ];
  const result = core.sortNewest(core.dedupePosts(posts));
  assert.deepEqual(result.map((post) => post.url), ["https://example.com/2", "https://example.com/1"]);
});

test("extract rental fields from topic text", () => {
  const text = "徐汇区漕河泾小区，近 9号线，整租一室一厅，租金：5.5k/月，有两张图。";
  assert.equal(core.extractPriceText(text), "5.5k/月");
  assert.equal(core.extractPrice(text), 5500);
  assert.equal(core.extractLayout(text), "一室一厅");
  assert.equal(core.extractSubway(text), "9号线");
  assert.equal(core.extractAreaHints(text)[0], "徐汇区漕河泾小区");
});
