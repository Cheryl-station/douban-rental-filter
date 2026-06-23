# Privacy Policy

Last updated: 2026-06-23

豆瓣租房筛选器 is a local browser extension for filtering Douban group rental posts in the user's own browser.

## Data Collection

This extension does not collect, sell, share, or upload personal data.

The extension reads Douban group pages only after the user opens a Douban group page and actively starts a scan. The scanned post titles, links, list metadata, and optional topic text are processed locally in the browser tab.

## Local Storage

The extension stores only the user's filter settings in `chrome.storage.local`, such as:

- include keywords
- area keywords
- exclude words
- match mode
- page count
- activity window
- budget
- detail-reading preference

The extension does not store a remote rental database.

## Network Requests

The extension sends requests only to Douban pages that the user is already browsing or explicitly scanning. These requests use the user's current browser session.

The extension does not send data to any third-party server controlled by the extension author.

## Verification and Login

The extension does not bypass login, captcha, verification, access limits, or other protective mechanisms. If Douban asks for login or verification, the extension stops scanning and asks the user to complete the action manually.

## Contact

For issues or privacy questions, please open a GitHub issue in this repository.
