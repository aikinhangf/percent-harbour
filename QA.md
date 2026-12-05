# 百分數海港 3D 版｜上線前檢查

測試日期為 2026 年 12 月 5 日。使用 macOS 上的 Playwright Chromium 159.0.8154.6、WebKit 27.2，以及 Codex 內建瀏覽器。iPad 模擬視窗為橫向 1024 × 768 和直向 768 × 1024。iPad 實機觸控、喇叭輸出及幀率尚未量度。

| 項目 | 結果 | 方法及證據 |
| --- | --- | --- |
| 單檔與資源獨立性 | 通過 | 用技能的 `check_single_html.py` 檢查正式產物。Three.js、3D 網格、素材與音效均內嵌或即時生成。測試伺服器只含一個 HTML 文件，瀏覽器阻截非文件請求；測試記錄只含文件請求。 |
| localStorage 故障防護 | 通過 | 四個獨立 WebKit 情境模擬 getter 拒絕存取、容量不足、損壞 JSON 和舊版設定。各自完成整局、重玩及切換音效。正常 Chromium 測試亦核對完成次數保存。 |
| 數學與適齡講解 | 通過 | 以獨立比例和交叉相乘窮舉 354 道題，涵蓋最簡分數、0%、100%、超過 100% 及整數株數。另驗證 1,000 組種子及所有搬運批次、增減方向和單位。見 [數學測試](tests/math.test.mjs) 及 [花苗分批操作](evidence/ipad-application.png)。 |
| 選項外觀中立 | 通過 | 兩種引擎比對未作答的顏色、邊框、亮度、陰影、尺寸和選取狀態。驗看正確選項在 [左](evidence/neutral-position-1.png)、[中](evidence/neutral-position-2.png)、[右](evidence/neutral-position-3.png) 的畫面。 |
| 觸控、防捲動、首次音效和鍵盤 | 通過（模擬） | WebKit 用真實觸控事件點選 3D 物件和光框完成整局，首次觸控啟動 AudioContext 並排程音源。Chromium 以真實觸控事件完成各站 3D 拖放，覆蓋放錯位置、取消拖動、百格板邊界和防捲動。桌面以鍵盤操作一局。另測 [直向暫停](evidence/ipad-portrait-pause.png)、音效切換及暫停恢復。 |

## 3D 任務驗證

- 場景用 WebGL 2 網格及正交攝影機。旋轉後的畫面像素有變，貨物按射線選取並移動，判定以世界座標的落點為準。
- 計算正確後，「下一項任務」仍停用。完成 [閥門](evidence/ipad-grid.png)、[種子箱](evidence/ipad-crate.png) 或所有花苗盤後才可繼續。放錯位置和取消拖動均保留原本已搬數量。
- 重新開始重設本局的灌溉、貨箱及花苗狀態。

重跑 `node --test tests/math.test.mjs` 及 `node tests/browser.mjs`。
