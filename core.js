(function attachCore(globalScope) {
  "use strict";

  const PAGE_SIZE = 25;

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function parseTokens(value) {
    return [...new Set(
      normalizeText(value)
        .split(/[\s,，、;；|]+/)
        .map((token) => token.trim())
        .filter(Boolean)
    )];
  }

  function containsAny(text, tokens) {
    return tokens.length === 0 || tokens.some((token) => text.includes(token));
  }

  function containsAll(text, tokens) {
    return tokens.length === 0 || tokens.every((token) => text.includes(token));
  }

  function matchesPost(post, filters) {
    const text = buildSearchText(post);
    const includeTokens = parseTokens(filters.include);
    const areaTokens = parseTokens(filters.area);
    const excludeTokens = parseTokens(filters.exclude);
    const includeMatches = filters.includeMode === "any"
      ? containsAny(text, includeTokens)
      : containsAll(text, includeTokens);

    if (!includeMatches || !containsAny(text, areaTokens)) {
      return false;
    }

    if (!excludeTokens.every((token) => !containsExcludedTerm(text, token))) {
      return false;
    }

    const budgetMax = Number(filters.budgetMax) || 0;
    if (budgetMax > 0 && post.details?.price) {
      return post.details.price <= budgetMax;
    }
    return true;
  }

  function buildSearchText(post) {
    const details = post.details || {};
    return normalizeText([
      post.title,
      post.author,
      details.text,
      details.priceText,
      details.layout,
      details.subway,
      ...(details.areas || []),
    ].filter(Boolean).join(" "));
  }

  function containsExcludedTerm(text, token) {
    if (token !== "中介") return text.includes(token);

    const withoutNegatedMentions = text.replace(
      /(?:(?:无|非|不是|拒绝|谢绝|不要|不接受)\s*中介|中介\s*(?:勿扰|免谈))/g,
      ""
    );
    return withoutNegatedMentions.includes(token);
  }

  function parseDoubanTime(value, nowValue = new Date()) {
    const raw = normalizeText(value);
    if (!raw) return null;

    const now = new Date(nowValue);
    let match = raw.match(/^(\d+)\s*分钟前$/);
    if (match) return new Date(now.getTime() - Number(match[1]) * 60_000);

    match = raw.match(/^(\d+)\s*小时前$/);
    if (match) return new Date(now.getTime() - Number(match[1]) * 3_600_000);
    if (raw === "刚刚") return now;

    match = raw.match(/^(今天|昨天)\s*(\d{1,2}):(\d{2})$/);
    if (match) {
      const date = new Date(now);
      date.setHours(Number(match[2]), Number(match[3]), 0, 0);
      if (match[1] === "昨天") date.setDate(date.getDate() - 1);
      return date;
    }

    match = raw.match(/^(?:(\d{4})[-/.])?(\d{1,2})[-/.](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (!match) return null;

    const explicitYear = match[1] ? Number(match[1]) : null;
    const year = explicitYear || now.getFullYear();
    const date = new Date(
      year,
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4] || 0),
      Number(match[5] || 0),
      0,
      0
    );

    // December viewed in January is usually from the previous year.
    if (!explicitYear && date.getTime() - now.getTime() > 7 * 86_400_000) {
      date.setFullYear(date.getFullYear() - 1);
    }
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function withinDays(post, days, nowValue = new Date()) {
    if (!days || days <= 0) return true;
    if (!post.activityAt) return false;
    return new Date(nowValue).getTime() - post.activityAt.getTime() <= days * 86_400_000;
  }

  function buildDiscussionUrl(currentUrl, pageIndex) {
    const url = new URL(currentUrl);
    const match = url.pathname.match(/^\/group\/([^/]+)/);
    if (!match) throw new Error("当前页面不是豆瓣小组页面");
    url.pathname = `/group/${match[1]}/discussion`;
    url.search = "";
    url.searchParams.set("start", String(pageIndex * PAGE_SIZE));
    return url.toString();
  }

  function extractPosts(doc, pageUrl) {
    const rows = [...doc.querySelectorAll("table.olt tr, .olt tr")];
    const posts = [];

    for (const row of rows) {
      const link = row.querySelector('td.title a[href*="/group/topic/"], a[href*="/group/topic/"]');
      if (!link) continue;

      const title = normalizeVisibleText(link.getAttribute("title") || link.textContent);
      if (!title) continue;

      const authorLink = row.querySelector("td:nth-child(2) a, .td-group-author a");
      const replyCell = row.querySelector("td.r-count, td:nth-last-child(2)");
      const timeCell = row.querySelector("td.time, td:last-child");
      const activityText = normalizeVisibleText(timeCell?.textContent || "");
      posts.push({
        title,
        url: new URL(link.getAttribute("href"), pageUrl).toString(),
        author: normalizeVisibleText(authorLink?.textContent || ""),
        replies: Number.parseInt(normalizeVisibleText(replyCell?.textContent || "0"), 10) || 0,
        activityText,
        activityAt: parseDoubanTime(activityText),
      });
    }
    return posts;
  }

  function extractTopicDetails(doc) {
    const contentNode = doc.querySelector([
      ".topic-content",
      ".rich-content",
      ".topic-doc .topic-content",
      ".topic-doc .bd",
      "#link-report",
      ".article",
    ].join(", "));
    const text = normalizeVisibleText(contentNode?.textContent || "");
    return {
      text,
      snippet: text.slice(0, 180),
      price: extractPrice(text),
      priceText: extractPriceText(text),
      layout: extractLayout(text),
      subway: extractSubway(text),
      areas: extractAreaHints(text),
      imageCount: doc.querySelectorAll(".topic-figure img, .topic-content img, .rich-content img").length,
    };
  }

  function extractPriceText(text) {
    const normalized = normalizeVisibleText(text);
    const patterns = [
      /(?:租金|价格|房租|月租|租|¥|￥)\s*[:：]?\s*((?:\d{3,5}|\d+(?:\.\d+)?\s*[kK])\s*(?:元|块|\/月|每月|月)?)/,
      /((?:\d{3,5}|\d+(?:\.\d+)?\s*[kK])\s*(?:元|块|\/月|每月|月))/,
    ];
    for (const pattern of patterns) {
      const match = normalized.match(pattern);
      if (match) return normalizeVisibleText(match[1]);
    }
    return "";
  }

  function extractPrice(text) {
    const priceText = extractPriceText(text);
    if (!priceText) return null;
    const match = normalizeText(priceText).match(/(\d+(?:\.\d+)?)\s*([kK]?)/);
    if (!match) return null;
    const amount = Number(match[1]);
    if (!Number.isFinite(amount)) return null;
    return match[2].toLowerCase() === "k" ? Math.round(amount * 1000) : Math.round(amount);
  }

  function extractLayout(text) {
    const normalized = normalizeVisibleText(text);
    const patterns = [
      /(\d\s*室\s*\d?\s*厅?\s*\d?\s*卫?)/,
      /(一室一厅|两室一厅|二室一厅|三室一厅|四室一厅|一居室|两居室|二居室|三居室|四居室|开间|主卧|次卧)/,
      /(整租|合租)/,
    ];
    for (const pattern of patterns) {
      const match = normalized.match(pattern);
      if (match) return normalizeVisibleText(match[1]);
    }
    return "";
  }

  function extractSubway(text) {
    const normalized = normalizeVisibleText(text);
    const match = normalized.match(/(?:近|距|距离|靠近)?\s*([\d一二三四五六七八九十]+号线|[A-Za-z0-9]+线|地铁\s*[\d一二三四五六七八九十A-Za-z0-9]+号?线?)/);
    return match ? normalizeVisibleText(match[1]) : "";
  }

  function extractAreaHints(text) {
    const normalized = normalizeVisibleText(text);
    const matches = normalized.match(/[\u4e00-\u9fa5A-Za-z0-9]{2,12}(?:区|镇|街道|路|站|园|苑|城|里|村|广场|中心|小区|公寓)/g) || [];
    return [...new Set(matches)].slice(0, 8);
  }

  function normalizeVisibleText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function dedupePosts(posts) {
    const seen = new Set();
    return posts.filter((post) => {
      if (seen.has(post.url)) return false;
      seen.add(post.url);
      return true;
    });
  }

  function sortNewest(posts) {
    return [...posts].sort((a, b) => {
      const aTime = a.activityAt?.getTime() || 0;
      const bTime = b.activityAt?.getTime() || 0;
      return bTime - aTime;
    });
  }

  const api = {
    PAGE_SIZE,
    buildSearchText,
    buildDiscussionUrl,
    dedupePosts,
    extractAreaHints,
    extractLayout,
    extractPosts,
    extractPrice,
    extractPriceText,
    extractSubway,
    extractTopicDetails,
    matchesPost,
    normalizeText,
    parseDoubanTime,
    parseTokens,
    sortNewest,
    withinDays,
  };

  globalScope.DoubanRentalCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
