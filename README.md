# novel.g1 — 小說文類第一組期末互動遊戲

- 線上玩：https://zerookt.github.io/novel.g1/game.html
- 劇情與世界觀紀錄：https://zerookt.github.io/novel.g1/

> **最終繳交的檔案是 `game.html`。** 它是自動合併出來的，**不要直接改它**，請改 `scenes/` 裡自己的場景檔。

## 資料夾結構

```
index.html              劇情與世界觀紀錄（不放遊戲場景）
game.html               ⚠ 自動產生的完整遊戲（繳交用，不要手動改）
scenes/                 ← 每個人改自己的檔案
  s0-home.html          場景 0　家裡（開場＆最終結局）　組員 1
  s1-pet-cafe.html      場景 1　數位寵物咖啡廳　　　　　組員 2
  s2-eco-park.html      場景 2　生態公園　　　　　　　　組員 3
  s3-hotel.html         場景 3　未來旅館　　　　　　　　組員 4
  s4-flying-car.html    場景 4　飛天車　　　　　　　　　組員 5
  s5-memory.html        場景 5　記憶輸出區塊　　　　　　組員 6
  s6-factory.html       場景 6　機器人工廠　　　　　　　組員 7
assets/                 ← 寫實場景圖片（AI 生成），提示詞在 assets/PROMPTS.md
  home/                 場景 0 的 3D 房間與參考截圖（所有場景的畫風基準）
tools/patch-room.mjs    把 3D 房間接進遊戲（加卡片、出門機關），產生 assets/home/room-game.html
src/                    共用引擎（組員 1 維護，其他人不用動）
  engine.js / engine.css / game.template.html
build.js                把 scenes/ 合併成 game.html 的程式
lecture/                課堂講義
```

## 怎麼改自己的場景

1. 打開 `scenes/` 裡你負責的檔案（用 VS Code 最方便）。
2. 直接在瀏覽器打開這個檔案，就能**單獨預覽你的場景**（畫面上方會有黃色的「預覽模式」標籤）。
3. 改文字：搜尋 `✏️`，那些就是最常需要改的地方。
4. 存檔，回到瀏覽器按 F5 看結果。
5. 改好後 commit、push。**GitHub 會自動把所有場景合併進 `game.html`**（約 1 分鐘），網站也會跟著更新。

> 想在自己電腦上看合併後的完整遊戲：在專案資料夾執行 `node build.js`，再打開 `game.html`。
> 執行 `node build.js --watch` 的話，每次存檔都會自動重新合併。

### ⚠ 合併規則（很重要）

- 只有 `<!-- SCENE:START -->` 到 `<!-- SCENE:END -->` 之間的內容會被放進 `game.html`，這兩行**不要刪掉**。
- 場景的 CSS 一律用自己的場景 id 開頭（例如 `#s2 .xxx`），才不會改到別人的場景。
- SVG 裡的 `id`、JavaScript 的全域變數和函式，請加上自己的場景前綴（例如 `s2-sky`、`s4CheckTried`），避免和別人撞名。
- 推之前先 `git pull`，因為 GitHub 會自動推送新的 `game.html`。

## 寫實畫面（AI 生圖）

1. 打開 `assets/PROMPTS.md`，複製自己場景的提示詞去生圖。
2. 照指定的檔名放進 `assets/`（例如 `assets/s1-cafe.jpg`），壓縮到 1 MB 以內。
3. 打開自己的場景檔預覽：畫面會自動換成照片，滑鼠移動可以轉頭環顧。
4. **按 E 進入編輯模式**，把發光的圓圈拖到照片上對應的東西，再把左下角顯示的 `style="left:..;top:.."` 複製貼回場景檔。
5. push 後，`build.js` 會把圖片直接打包進 `game.html`，繳交時還是只有一個檔案。

還沒有圖片的場景，會先用插圖代替，遊戲一樣能玩。

## 場景檔怎麼寫

每個場景檔有三塊：

1. **畫面**：`<section class="scene" id="s1">` 裡的 SVG 插圖。有 `data-depth` 的圖層會隨滑鼠移動，做出景深。
2. **熱點**：畫面上可以點的發光圓圈。
   ```html
   <!-- 點了只會說話：用 | 分隔句子 -->
   <button class="hotspot" style="left:30%;top:60%" data-label="小貓"
     data-say="第一句。|第二句。"></button>

   <!-- 點了會執行 actions 裡的 relic 函式；class 加 relic 會變藍色 -->
   <button class="hotspot relic" style="left:70%;top:86%" data-label="失物箱" data-act="relic"></button>

   <!-- data-lock：一開始隱藏，要用 g.unlock('exit') 才會出現；class 加 exit 會變粉紅色 -->
   <button class="hotspot exit" style="left:86%;top:40%" data-label="後門" data-act="leave" data-lock="exit"></button>
   ```
   `left` / `top` 是百分比位置（畫面是 1600 × 900，所以 x ÷ 16、y ÷ 9 就是百分比）。
3. **劇情腳本**：`Game.scene('s1', { ... })`。

### 場景 API（在 `enter` 和 `actions` 裡用 `g.` 呼叫）

| 寫法 | 作用 |
|---|---|
| `await g.say(['第一句', '系統::第二句'])` | 顯示對話。`名字::內容` 會顯示說話者名字 |
| `await g.choose(['A', 'B'], { prompt: '問題' })` | 顯示選項，回傳玩家選的那一個 |
| `await g.choose([...], { timeout: 3000 })` | 有時間限制的選項，時間到回傳 `null` |
| `await g.relic({ name, emoji, desc, memory: [...] })` | 撿起遺物 → 播放「過去的回憶」畫面 |
| `await g.stamp(1)` | 獲得第 1 枚印章（1～6） |
| `g.objective('文字')` | 更新左上角的目標 |
| `g.unlock('名稱')` / `g.relock('名稱')` | 顯示／隱藏有 `data-lock="名稱"` 的熱點 |
| `await g.goto('s2')` | 前往下一個場景 |
| `await g.resetLoop()` | 記憶重置：清空印章，回到場景 0 |
| `g.hasStamp(1)` / `g.stampCount` / `g.loop` | 查詢目前狀態 |
| `g.flags` | 自己的小筆記本，可以記任何東西（重置時會清空） |
| `g.shake()` / `g.flash('#f00')` / `g.toast('文字')` / `await g.wait(500)` | 畫面震動、閃光、提示、等待 |
| `await g.eyes(0.5, 1200)` / `await g.blink()` | 第一人稱眼皮：0 閉上、1 睜開；眨眼 |
| `await g.blur(10, 800)` | 視線模糊（剛睡醒、暈眩），0 恢復清楚 |
| `await g.look(30, 50, 2000)` | 鏡頭轉向照片上的某個位置（百分比） |
| `await g.view('room')` | 切換到同場景的另一張照片（例如躺著 → 坐起來） |

照片的鏡頭晃動可以用 `data-motion` 設定：`breath`（預設，呼吸）、`lying`（躺著）、`car`（坐車）、`none`（不動）。

## 彩蛋

場景裡標 🥚 的地方，是偷偷放進去的課堂文本小巧思（例如咖啡廳的熊貓 Marco & Polo、旅館名字 VASHTI、記憶中心的 REMEM）。它們只是背景裝飾，不影響劇情，不要的話可以直接刪掉。
