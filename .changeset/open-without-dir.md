---
"@reuse-sh/lightbox": patch
---

Open in browsers without the `:dir()` selector, such as Chrome before 120 and Safari before 16.4. There, `open()` threw a `SyntaxError` and no photo showed.
