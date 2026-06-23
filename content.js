(function initializeExtension() {
  "use strict";

  if (window.__doubanRentalFilterLoaded) return;
  window.__doubanRentalFilterLoaded = true;

  const core = globalThis.DoubanRentalCore;
  const DEFAULTS = {
    include: "",
    area: "",
    exclude: "中介",
    includeMode: "all",
    pages: 3,
    days: 7,
    budgetMax: "",
    readDetails: "yes",
    detailLimit: 50,
  };

  const launcher = document.createElement("button");
  launcher.id = "drf-launcher";
  launcher.type = "button";
  launcher.textContent = "筛选租房";
  launcher.addEventListener("click", () => togglePanel(true));
  document.body.appendChild(launcher);

  const panel = document.createElement("aside");
  panel.id = "drf-panel";
  panel.hidden = true;
  panel.innerHTML = `
    <header class="drf-header">
      <div>
        <strong>豆瓣租房筛选器</strong>
        <small>仅在本机处理数据</small>
      </div>
      <button type="button" class="drf-icon-button" data-action="close" aria-label="关闭">×</button>
    </header>
    <form id="drf-form">
      <label>包含关键词
        <input name="include" placeholder="主卧 可养猫" autocomplete="off">
      </label>
      <div class="drf-inline">
        <label>匹配方式
          <select name="includeMode">
            <option value="all">全部包含</option>
            <option value="any">任一包含</option>
          </select>
        </label>
        <label>区域
          <input name="area" placeholder="徐汇 静安" autocomplete="off">
        </label>
      </div>
      <label>排除词
        <input name="exclude" placeholder="中介 短租 隔断" autocomplete="off">
      </label>
      <div class="drf-inline">
        <label>最高预算
          <input name="budgetMax" inputmode="numeric" placeholder="例如 5500" autocomplete="off">
        </label>
        <label>读取正文
          <select name="readDetails">
            <option value="yes">开启</option>
            <option value="no">关闭</option>
          </select>
        </label>
      </div>
      <div class="drf-inline">
        <label>读取页数
          <select name="pages">
            <option value="1">1 页</option>
            <option value="3">3 页</option>
            <option value="5">5 页</option>
            <option value="10">10 页</option>
          </select>
        </label>
        <label>详情上限
          <select name="detailLimit">
            <option value="25">25 条</option>
            <option value="50">50 条</option>
            <option value="100">100 条</option>
          </select>
        </label>
      </div>
      <div class="drf-inline">
        <label>活跃时间
          <select name="days">
            <option value="0">不限</option>
            <option value="1">24 小时</option>
            <option value="3">3 天</option>
            <option value="7">7 天</option>
            <option value="30">30 天</option>
          </select>
        </label>
      </div>
      <button class="drf-primary" type="submit">扫描并筛选</button>
    </form>
    <div id="drf-status" role="status">输入条件后开始扫描。开启“读取正文”后会低频进入帖子提取价格、户型和地铁线索。</div>
    <div id="drf-results"></div>
    <footer>按小组列表“最后回应”时间倒序，不代表原始发帖时间。</footer>
  `;
  document.body.appendChild(panel);

  const form = panel.querySelector("#drf-form");
  const status = panel.querySelector("#drf-status");
  const results = panel.querySelector("#drf-results");
  let scanning = false;

  panel.querySelector('[data-action="close"]').addEventListener("click", () => togglePanel(false));
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "DOUBAN_RENTAL_TOGGLE") togglePanel(panel.hidden);
  });

  restoreSettings();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (scanning) return;

    const settings = readSettings();
    await chrome.storage.local.set({ doubanRentalFilters: settings });
    scanning = true;
    form.querySelector('button[type="submit"]').disabled = true;
    results.replaceChildren();

    try {
      const posts = await scanPages(settings.pages);
      const basePosts = core.dedupePosts(posts)
        .filter((post) => core.withinDays(post, settings.days));
      const detailedPosts = await hydratePostDetails(basePosts, settings);
      const filtered = core.sortNewest(
        detailedPosts
          .filter((post) => core.matchesPost(post, settings))
      );
      renderResults(filtered, posts.length);
    } catch (error) {
      setStatus(error.message || "扫描失败，请稍后重试。", "error");
    } finally {
      scanning = false;
      form.querySelector('button[type="submit"]').disabled = false;
    }
  });

  function togglePanel(show) {
    panel.hidden = !show;
    launcher.hidden = show;
  }

  async function restoreSettings() {
    const stored = await chrome.storage.local.get("doubanRentalFilters");
    const settings = { ...DEFAULTS, ...(stored.doubanRentalFilters || {}) };
    for (const [key, value] of Object.entries(settings)) {
      if (form.elements[key]) form.elements[key].value = String(value);
    }
  }

  function readSettings() {
    const data = new FormData(form);
    return {
      include: data.get("include") || "",
      area: data.get("area") || "",
      exclude: data.get("exclude") || "",
      includeMode: data.get("includeMode") === "any" ? "any" : "all",
      pages: Math.min(10, Math.max(1, Number(data.get("pages")) || 1)),
      days: Math.max(0, Number(data.get("days")) || 0),
      budgetMax: Math.max(0, Number(data.get("budgetMax")) || 0),
      readDetails: data.get("readDetails") === "no" ? "no" : "yes",
      detailLimit: Math.min(100, Math.max(1, Number(data.get("detailLimit")) || 50)),
    };
  }

  async function scanPages(pageCount) {
    const allPosts = [];
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      setStatus(`正在读取第 ${pageIndex + 1}/${pageCount} 页，已发现 ${allPosts.length} 条…`);
      const url = core.buildDiscussionUrl(location.href, pageIndex);
      const response = await fetch(url, { credentials: "include", redirect: "follow" });
      if (!response.ok) throw new Error(`豆瓣返回 ${response.status}，扫描已停止。`);

      const html = await response.text();
      if (/sec\.douban\.com|captcha|异常请求|请登录后再访问|登录后才能/.test(`${response.url} ${html}`)) {
        throw new Error("豆瓣要求登录或验证。请在当前浏览器完成验证后再试。");
      }

      const doc = new DOMParser().parseFromString(html, "text/html");
      const pagePosts = core.extractPosts(doc, url);
      if (pagePosts.length === 0) {
        if (pageIndex === 0) throw new Error("没有解析到帖子，豆瓣页面结构可能已变化。");
        break;
      }
      allPosts.push(...pagePosts);

      if (pageIndex < pageCount - 1) await delay(900 + Math.random() * 600);
    }
    return allPosts;
  }

  async function hydratePostDetails(posts, settings) {
    if (settings.readDetails !== "yes") return posts;

    const limitedPosts = posts.slice(0, settings.detailLimit);
    for (let index = 0; index < limitedPosts.length; index += 1) {
      const post = limitedPosts[index];
      setStatus(`正在读取正文 ${index + 1}/${limitedPosts.length}：${post.title.slice(0, 18)}…`);
      try {
        post.details = await fetchTopicDetails(post.url);
      } catch (error) {
        post.detailError = error.message || "正文读取失败";
      }

      if (index < limitedPosts.length - 1) await delay(1100 + Math.random() * 900);
    }
    return posts;
  }

  async function fetchTopicDetails(url) {
    const response = await fetch(url, { credentials: "include", redirect: "follow" });
    if (!response.ok) throw new Error(`详情页返回 ${response.status}`);

    const html = await response.text();
    if (/sec\.douban\.com|captcha|异常请求|请登录后再访问|登录后才能/.test(`${response.url} ${html}`)) {
      throw new Error("豆瓣要求登录或验证");
    }

    const doc = new DOMParser().parseFromString(html, "text/html");
    return core.extractTopicDetails(doc);
  }

  function renderResults(filtered, scannedCount) {
    setStatus(`扫描 ${scannedCount} 条，筛选出 ${filtered.length} 条。`, "success");
    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "drf-empty";
      empty.textContent = "没有匹配结果，可以减少关键词或扩大活跃时间。";
      results.appendChild(empty);
      return;
    }

    const list = document.createElement("ol");
    list.className = "drf-result-list";
    for (const post of filtered) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = post.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      appendHighlightedText(link, post.title, readSettings());

      const meta = document.createElement("div");
      meta.className = "drf-result-meta";
      meta.textContent = [
        post.author || "未知作者",
        `${post.replies} 回应`,
        post.activityText || "时间未知",
      ].join(" · ");
      item.append(link, meta);

      const detailSummary = buildDetailSummary(post);
      if (detailSummary) {
        const details = document.createElement("div");
        details.className = "drf-result-details";
        details.textContent = detailSummary;
        item.appendChild(details);
      }
      list.appendChild(item);
    }
    results.appendChild(list);
  }

  function buildDetailSummary(post) {
    const details = post.details;
    if (!details) return post.detailError ? `正文未读取：${post.detailError}` : "";

    const parts = [];
    if (details.price) parts.push(`约 ${details.price} 元/月`);
    else if (details.priceText) parts.push(details.priceText);
    if (details.layout) parts.push(details.layout);
    if (details.subway) parts.push(details.subway);
    if (details.areas?.length) parts.push(details.areas.slice(0, 3).join("、"));
    if (details.imageCount) parts.push(`${details.imageCount} 图`);
    return parts.join(" · ");
  }

  function appendHighlightedText(container, text, settings) {
    const tokens = [...core.parseTokens(settings.include), ...core.parseTokens(settings.area)];
    if (tokens.length === 0) {
      container.textContent = text;
      return;
    }

    const escaped = tokens
      .sort((a, b) => b.length - a.length)
      .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = new RegExp(`(${escaped.join("|")})`, "ig");
    for (const part of text.split(pattern)) {
      if (!part) continue;
      const matched = tokens.some((token) => token === part.toLowerCase());
      const node = matched ? document.createElement("mark") : document.createTextNode(part);
      if (matched) node.textContent = part;
      container.appendChild(node);
    }
  }

  function setStatus(message, type = "info") {
    status.textContent = message;
    status.dataset.type = type;
  }

  function delay(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }
})();
