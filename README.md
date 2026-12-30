# CatDat Admin

This repository contains the admin functionality for [CatDat](https://github.com/ScriptRaccoon/CatDat). It provides an API used by CatDat as well as a password-protected admin page.

It was created in [this PR](https://github.com/ScriptRaccoon/CatDat/pull/278). Before that PR, this functionality was part of the CatDat repository itself.

## End-to-end tests

The [Playwright](https://playwright.dev) tests are in `e2e/`. They need a local Redis on port 6379 and start their own dev server, configured by `.env.test`.

```sh
pnpm exec playwright install chromium # only once
pnpm e2e
```
