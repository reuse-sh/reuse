---
"@reuse-sh/gallery": patch
---

Justified gallery: items appended after the last ones are broken into rows from the last row on, and a layout at an unchanged width keeps its rows. A page loaded under the reader no longer reshuffles the photos they are looking at. An item in a hidden row that the page hides as well now stays out of the rows after `refresh()`.
