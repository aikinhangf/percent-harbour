# 百分數海港

香港小六百分數遊戲。復育三個海港地點，練習百格板、百分數與分數／小數互化，以及按原有數量調配花苗。

用 iPad Safari 橫向開啟 [百分數海港](https://aikinhangf.github.io/percent-harbour/)，或用電腦瀏覽器開啟 [index.html](index.html)。遊戲有 11 項任務和答後講解，支援觸控、滑鼠和鍵盤。

- 百格板可輕觸、拖動或用 ＋／− 調整。鍵盤可用方向鍵，Home 清空，End 接通全部。
- 裝配台可按選項卡，再按確認。鍵盤可按 1–3 選卡，用 Tab 移到確認按鈕並按 Enter。
- 按「暫停」或 Esc 暫停。在暫停視窗按「繼續遊戲」或 Esc 返回。

## 本機開發

```sh
node build.mjs
node --test tests/math.test.mjs
npm install
npx playwright install chromium webkit
node tests/browser.mjs
```

HTML 包含遊戲所需的程式、海港圖像及生成音效。參閱 [玩法研究](RESEARCH.md) 和 [測試報告](QA.md)。
