# 百分數海港

香港小六 3D 百分數遊戲。每局復育三個海港地點，練習百格板、百分數與分數／小數互化，以及按原有株數調配花苗。

用 iPad Safari 橫向開啟 [百分數海港](https://aikinhangf.github.io/percent-harbour/)，或下載 [index.html](index.html) 後用電腦瀏覽器開啟。每局 11 項任務，無倒數。

- 拖動 3D 海港的空地可轉視角，也可按場景右上方的旋轉鍵。
- 灌溉可直接點選 3D 百格板，也可用右側百格板和 ＋／− 微調。鍵盤方向鍵可調整格數，Home 清空，End 接通全部。
- 答對後，把閥門、種子箱或花苗盤拖到場景的光框。也可先點物件，再點光框。花苗須按盤運送，累積株數會即時更新。
- 鍵盤可用 1–3 選卡、Tab 和 Enter 操作「拿起」及「放置」，Esc 暫停或繼續。

裝置須支援 WebGL 2 以顯示 3D。若圖形引擎不可用，遊戲提供平面地圖及「拿起」「放置」按鈕，可完成數學及搬運步驟。

## 本機開發

```sh
npm install
node build.mjs
node --test tests/math.test.mjs
npx playwright install chromium webkit
node tests/browser.mjs
```

單檔 HTML 內含 Three.js、原創場景與生成音效。Three.js 採用 [MIT 授權](THREE-LICENSE.txt)。另見 [玩法研究](RESEARCH.md) 和 [測試報告](QA.md)。
