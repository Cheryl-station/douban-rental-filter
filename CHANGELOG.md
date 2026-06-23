# Changelog

## 0.2.0 - 2026-06-23

- Added optional low-frequency topic detail reading.
- Added extraction for price, layout, subway or area hints, and image count.
- Added maximum budget filtering when a price can be recognized.
- Added detail reading limit to avoid overly dense requests.
- Expanded matching from title and author to title, author, topic text, and extracted fields.
- Updated README and tests for the detail-reading flow.

## 0.1.0 - 2026-06-23

- Added a local Chrome Manifest V3 extension for Douban rental group filtering.
- Added multi-page discussion scanning for 1, 3, 5, or 10 pages.
- Added include keywords, area tokens, exclude words, activity window, and newest-first sorting.
- Added local settings storage and no-server processing.
- Added tests for token parsing, matching, time parsing, dedupe, and sorting.
