# 百分數海港｜上線前檢查

測試日期為 2026 年 12 月 3 日。瀏覽器測試使用 macOS 上的 Playwright Chromium 159.0.8154.6 和 WebKit 27.2。iPad 模擬視窗為 1024 × 768 和 768 × 1024，另外在 Codex 內建瀏覽器操作首頁和百格板。iPad 實機觸控、喇叭輸出及幀率尚未量度。

| 項目 | 結果 | 方法及證據 |
| --- | --- | --- |
| 單檔與資源獨立性 | 通過 | 技能的 `check_single_html.py` 檢查發佈檔。瀏覽器測試從只含 `index.html` 的隔離資料夾載入、開始、操作、播音及重玩。阻截非文件請求，測試記錄只有文件請求。另核對伺服器回應與本地檔案逐位元相同。 |
| localStorage 故障防護 | 通過 | 取得 storage、讀取／解析 JSON 和寫入均有例外處理。四個獨立 WebKit 測試模擬拒絕存取、容量不足、損壞 JSON 和舊版本設定。各自完成整局、重玩及切換音效，沒有未處理例外。正常 Chromium 測試另查已完成次數保存。 |
| 數學與適齡講解 | 通過 | `node --test tests/math.test.mjs` 窮舉當前 354 道題，以獨立整數比例、交叉相乘及唯一答案驗算，涵蓋最簡分數、0%、100%、超過 100% 及整數株數。另驗證 1,000 組固定種子回合。實玩覆蓋答錯提示、答對算式和分段比例條。見[百格板](evidence/ipad-grid.png)和[應用題回饋](evidence/ipad-application.png)。 |
| 選項外觀中立 | 通過 | 以兩種引擎比對未作答的顏色、邊框、亮度、陰影、尺寸和選取狀態。檢視正確答案分別在[左](evidence/neutral-position-1.png)、[中](evidence/neutral-position-2.png)、[右](evidence/neutral-position-3.png)的未作答畫面。 |
| 觸控、防捲動、首次音效和鍵盤 | 通過（模擬） | WebKit 以真實瀏覽器輕觸操作兩局，確認首次開始的觸控啟動 AudioContext，答後有音源事件。Chromium 觸控測試覆蓋滑動、反向、取消復原、邊界及無頁面捲動。桌面鍵盤完成一局，覆蓋方向鍵、Home／End、1–3、Enter 和 Esc。另測暫停、視窗失焦及[橫直向轉換](evidence/ipad-portrait-pause.png)。 |

## 重跑

```sh
node build.mjs
node --test tests/math.test.mjs
node tests/browser.mjs
```

瀏覽器驗證程式見 [tests/browser.mjs](tests/browser.mjs)。截圖全部取自實際執行中的 HTML。
