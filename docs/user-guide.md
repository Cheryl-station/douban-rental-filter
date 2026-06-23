# User Guide

## What This Extension Does

豆瓣租房筛选器 is a local Chrome extension that helps filter Douban rental group posts. It can scan recent discussion pages, optionally read topic details at a low frequency, and filter posts by keywords, area, budget, exclude words, and activity time.

## Install Locally

1. Download and unzip the extension package.
2. Open `chrome://extensions/` in Chrome.
3. Enable Developer mode.
4. Click Load unpacked.
5. Select the folder that directly contains `manifest.json`.
6. Log in to Douban.
7. Open a Douban group discussion page.
8. Click the floating 筛选租房 button.

## Recommended First Scan

Start conservatively:

- Pages: 1 or 3
- Detail reading: on
- Detail limit: 25 or 50
- Activity time: 7 days

If results are too few, switch match mode from 全部包含 to 任一包含, add nearby subway stations or neighborhood names to the area field, or temporarily reduce exclude words.

## Field Meaning

- 包含关键词: rental requirements such as 主卧, 整租, 可养猫, 近地铁.
- 区域: areas, districts, subway stations, or neighborhood names.
- 最高预算: maximum monthly rent. If a price is recognized in the topic body, posts above this budget are hidden.
- 排除词: unwanted terms such as 中介, 短租, 隔断.
- 读取正文: whether to open topic details and extract more information.
- 详情上限: maximum number of topics to read in detail.
- 活跃时间: filters by Douban list activity time, not original publish time.

## Important Limits

- Price, layout, subway, and area extraction are rule-based and may miss informal wording.
- Activity time is the list's last-reply time, not the original publish time.
- The extension does not verify whether a rental post is real.
- The extension does not bypass Douban login, captcha, or verification.
