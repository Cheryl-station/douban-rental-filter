# Chrome Web Store Notes

This project can be prepared for Chrome Web Store submission, but it should be reviewed carefully before publishing.

## Suggested Store Positioning

Use language such as:

> A local filtering assistant for Douban rental group pages.

Avoid positioning it as a crawler, scraper, bulk data collector, or rental database.

## Permission Explanation

Current permissions:

- `storage`: saves filter settings locally.
- `activeTab`: allows the extension action to interact with the current active Douban tab.
- host permissions for `douban.com`: required to read Douban group list and topic pages selected by the user.

## Privacy Claims

The store listing and privacy form should clearly state:

- no user data is sold
- no user data is uploaded to the extension author's server
- post data is processed locally in the browser
- filter settings are stored locally with `chrome.storage.local`
- the extension does not bypass login, captcha, or access controls

## Assets Still Needed

- Icons: 16, 32, 48, and 128 px.
- Store screenshots.
- Short description.
- Detailed description.
- Privacy policy URL.
- Optional GitHub release package.
