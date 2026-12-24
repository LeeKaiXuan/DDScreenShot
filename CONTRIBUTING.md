# 開發與發布

外部貢獻請 fork 後對 `develop` 發 PR，不需要改版號。

## 分支

| 分支 | 用途 | 從哪裡開 | 合併到 |
|---|---|---|---|
| `main` | 已發布的版本，只接受 PR | | |
| `develop` | 日常開發 | | `main` |
| `hot-fix/<名稱>` | 修緊急 bug | `main` | `main`，發布後再併回 `develop` |

## 版號

格式為 `v<major>.<minor>.<patch>`，存在 `manifest.json` 的 `version`（不含 `v`）。

| PR 來源 | 版號變化 | 例：目前 1.2.3 |
|---|---|---|
| `hot-fix/<名稱>` | patch + 1 | 1.2.4 |
| `develop`，新增功能 | minor + 1，patch 歸零 | 1.3.0 |
| `develop`，不相容的改動 | major + 1，其餘歸零 | 2.0.0 |

不符合規則的 PR 會被 CI 擋下。

## 發布新功能

1. 在 `develop` 執行 `python scripts/version.py bump minor`（或 `major`），commit 並 push。
2. 對 `main` 發 PR，PR 內文會成為 release 說明。
3. CI 通過後用 **Create a merge commit** 合併，之後會自動建立 tag、release 和安裝用的 zip。

## 修緊急 bug

1. 從最新的 `main` 開分支：`git switch -c hot-fix/<名稱> origin/main`。
2. 修好後執行 `python scripts/version.py bump patch`，commit 並 push。
3. 對 `main` 發 PR 並合併，會自動發布。
4. 把 `main` 併回 `develop`，否則 `develop` 會缺少這次修正。如果 `develop` 已經改過版號，`manifest.json` 會衝突，保留 `develop` 的版號即可。

## 測試

- 執行 `python scripts/run_browser_tests.py` 檢查命名規則和 GIF 編碼（需要 Chrome），也可以直接用瀏覽器開啟 `tests/` 裡的網頁。
- 執行 `python tests/test_version.py` 檢查版號規則。

CI 會在每個 PR 自動執行以上測試。
