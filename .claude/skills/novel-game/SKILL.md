---
name: novel-game
description: 小說文類第一組期末互動遊戲（未來城市、集章、記憶重置）的開發規則。只要要新增或修改遊戲場景、對白、熱點、遺物、印章、寫實照片、生圖提示詞、game.html、index.html（劇情與世界觀紀錄）、場景的公開分享連結，或要加入課堂文本彩蛋，就先載入這個 skill。
---

# 第一組互動遊戲：開發規則

## 最重要的四條規則

1. **不要改寫劇本。** 劇本以組員的企劃為準（看 `index.html` 的「場景」區塊）。場景內容、遺物、印章名稱、二選一結果、場景串接順序都不能自己改。需要補對白時寫短一點，加上 `✏️` 標記讓組員改，並在回覆裡說明哪些是你補寫的。
2. **課堂概念只能當彩蛋。** `lecture/` 裡的文本概念只能放在背景物件、招牌、新聞跑馬燈、可點的小物件裡，並標 `🥚`，絕對不能變成主線劇情。
3. **`game.html` 不要手動改。** 它是 `node build.js` 從 `scenes/` 合併出來的，最終繳交的就是它。
4. **`index.html` 只記錄劇情和世界觀**，不放任何遊戲場景或互動。

## 檔案結構

| 路徑 | 用途 |
|---|---|
| `scenes/s0-home.html` … `s6-factory.html` | 每個場景一個檔案，可以單獨用瀏覽器預覽（`<body data-preview="sN">`） |
| `src/engine.js`、`src/engine.css` | 共用引擎（HUD、對話、選項、遺物回憶、集章卡、Loop 重置、第一人稱鏡頭） |
| `src/game.template.html` | game.html 的外殼 |
| `build.js` | 合併場景＋把 `assets/` 圖片轉成 data URI 打包進 game.html。`--watch` 會持續合併 |
| `assets/` | AI 生成的寫實圖片；提示詞在 `assets/PROMPTS.md` |
| `.github/workflows/build-game.yml` | push 後自動重新合併 game.html 並推回 main |
| `tools/patch-park.js` | 讓組員 3 的公園檔載入 `assets/s2park/park-public.js`（見「畫風」裡的場景 2） |
| `tools/patch-cafe.js` | 讓組員 2 的咖啡廳檔載入 `assets/s1petcafe/cafe-public.js`（見「畫風」裡的場景 1 3D 版） |
| `tools/patch-memory.js` | 讓組員 6 的記憶輸出終端載入 `assets/s3.memory/memory-game.js`（見「畫風」裡的場景 3） |
| `tools/patch-car.js` | 讓組員 5 的飛天車載入 `assets/s4.flying_car/car-public.js`（見「畫風」裡的場景 4） |
| `tools/patch-hotel.js` | 讓組員 4 的旅館載入 `assets/s5.hotel/hotel-public.js`（見「畫風」裡的場景 5） |

場景與負責人：s0 家裡（組員 1，開場＋最終提問＋`#end` 美麗世界）、s1 數位寵物咖啡廳（2）、s2 生態公園（3）、s3 記憶輸出區塊（6）、s4 飛天車（5）、s5 未來旅館（4）、s6 機器人工廠（7）。另外有 `lobby`（大廳：語言、角色、貓咪彩蛋）和 `map`（街區，3D 本體在 `assets/map/street.html`）。

**遊戲流程（統整後）**：大廳 → s0 家 → 出門到街區（map）→ 在街區走到各門口進入場景 → **每個場景結束都回到街區** `g.goto('map', { from: 'sN' })`（站在那個場景的門口；要站在別的門口用 `spawn`，例如飛天車強制停靠 → `{ from: 's4', spawn: 's5' }`）→ 集滿六章後東邊的黑洞打開 → s0 最終提問。
- 例外：**S1 咖啡廳結束後從後門直接進 S2 生態公園**（劇情：麻糬跟著走進公園），不經過街區；S1 會自己設 `flags.done_s1`。S2 結束再回街區，站在公園正門。**S3 → S4 → S5 也是直接接**：記憶輸出區塊「進入下一站：搭車」→ 飛天車，飛天車強制停進旅館空橋「走進旅館」→ s5（各自設 `done_sN`；再訪時結尾回街區）。
- 開放規則：拿到集章卡後開家和 S1；S2～S6 要有前一站的印章；黑洞要第 6 枚。s3 上傳記憶會重置一切。
- **再訪**：回街區時引擎會記 `flags.done_sN`。之後從街區再進去，引擎不會重播 `enter`、不會清掉解開的熱點和畫面，改呼叫場景的 `revisit(g)`；沒寫的話預設是「打開出口」或給一個「回到街區」按鈕。s0 用 `ownRevisit: true` 自己處理（從街區回家：房間維持原狀、不再醒來，透過 `{room:'return'}`）。
- 出口動作要能處理再訪：已經 `done_sN` 就直接 `goto('map')`，不要重播離場劇情。

**街區 `assets/map/street.html` 的做法（改之前先讀）**：預設第一人稱（V 切第三人稱、C 蹲下、滑鼠指貓會停下來看你、點貓直接摸）；人物用 three.js 官方 Michelle／Soldier glTF（CDN），貓是手工模型＋多層殼做毛。建築走場景 0 的材質路線：canvas 牆面貼圖兼凹凸（雨痕、髒污、接縫、裂痕、木牆裙），窗框／窗台／玻璃是立體的 InstancedMesh，亮窗用屋內貼圖；天空做反射環境；GTAO 環境光遮蔽（葉子、貓毛、招牌、透明物件用 `userData.noAO` 排除）；後製 4× MSAA。葉子是 `leafBlob()` 的一片片卡片，最後 `flushFoliage()` 一次建好；葉子只投影不收影、`alphaToCoverage`，避免閃爍。鏡頭邊框的模糊／色差要保持很輕。預覽參數：`?all ?from=sN ?who= ?view=tp ?overview ?freeze ?cam=x,y,z,lx,ly,lz ?crouch`。

## 場景檔的寫法

- 只有 `<!-- SCENE:START -->` 到 `<!-- SCENE:END -->` 之間會被合併，這兩行絕對不能刪。
- 場景結構：`<section class="scene" id="sN">` → 插圖 `.layer`（SVG，沒有照片時的備用畫面）→ `.view`（寫實照片＋熱點）→ `<style>` → `<script>Game.scene('sN', {...})</script>`。
- **避免撞名**：CSS 一律用 `#sN` 開頭；SVG 的 id、JS 的全域變數和函式都加上場景前綴（`s2-sky`、`s4CheckTried`、`S6_THRESHOLD`）。
- 熱點：`<button class="hotspot [relic|exit]" style="left:X%;top:Y%" data-label="名稱" data-say="句子|句子">`，或用 `data-act="函式名"` 呼叫 `actions`。`data-lock="名稱"` 代表一開始隱藏，要 `g.unlock('名稱')` 才出現。座標是相對於 `.view`（照片）的百分比。
- 只屬於插圖的 HTML 疊層要加 `class="svg-only"`，換成照片時會自動隱藏。
- 每個場景的固定流程：探索 → 撿遺物 `g.relic()` → 看見過去 → `g.stamp(n)` → `g.unlock('exit')` → `g.goto('map', { from: 'sN' })`（回街區，不再直接跳下一場景）。

## 引擎 API（`enter(g, opts)` 和 `actions` 裡用）

`g.say([...])`（`名字::內容` 會顯示說話者）、`g.choose(options, {prompt, timeout})`、`g.relic({name, emoji, img, desc, memory})`、`g.stamp(n)`、`g.objective(text)`、`g.unlock/relock(name)`、`g.goto(id, opts)`、`g.resetLoop()`、`g.hasStamp(n)`、`g.stampCount`、`g.loop`、`g.flags`、`g.shake()`、`g.flash(color)`、`g.toast(html)`、`g.wait(ms)`。

第一人稱：`g.eyes(0~1, ms)`、`g.blink()`、`g.blur(px, ms)`、`g.look(x%, y%, ms)`、`g.view('名稱', {from:'up'})`、`g.hasPhoto(name)`。場景設定 `eyesClosed: true` 代表進場時眼睛是閉著的。`.view` 的 `data-motion`：`breath`（預設）、`lying`、`car`、`none`。

鏡頭拉近拉遠（所有場景都有）：滾輪、`+`／`-`（`0` 回原本）、手機雙指捏合、右下的 ＋／− 按鈕。照片場景直接縮放（最小到照片剛好蓋滿畫面）、插圖只能放大；**3D 場景**（iframe）在 `Game.scene` 寫 `zoom: [0.65, 1.8]`，引擎會傳 `{zoom: z}` 給 iframe，iframe 改鏡頭 FOV、自己處理滾輪後回傳 `{zoomed: z}`，啟動時傳 `{zoomHello: 1}` 要目前倍率（範例：`room-cell.html`、`street.html` 最後面的 setZoom）。場景自己畫 3D 的話寫 `onZoom(z, g)`。`zoom: false` 關掉。也可以用 `g.zoom(z)`、`g.zoomLevel`。之後把生態公園的 3D 接進 s2 時，要照這個方式加上。

## 畫風（基準：`assets/home/`）

- **所有場景都要跟 `assets/home/` 的 3D 房間同一種質感**：寫實即時渲染、陰天柔和自然光、偏灰藍的低飽和調色、有使用痕跡的材質、廣角輕微變形、邊緣色差、明顯底片顆粒、深暗角、淺景深、安靜憂鬱的氣氛。第一人稱，可以帶到主角的手和灰色毛衣袖子。
- **未來感要落地**：科技寫實地融入日常，不要霓虹、賽博龐克或卡通感。
- 介面也跟房間一致：毛玻璃膠囊按鈕、白色圓點熱點加深色標籤、置中的半透明字幕、安靜的黑底載入畫面。不要用花俏的遊戲 HUD。
- 場景 0 的房間是 `assets/home/room-cell.html`（iframe）：以 `assets/home/new/` 的參考圖為原則、用 three.js 程式搭建的居住艙。**參考圖只當畫風指引，不要把圖片直接當貼圖或全景圖（不要「烘焙」）**。可以單獨打開預覽（`?shot=default|left|right|stand` 直接停在某個視角，`?lang=en` 英文）。跟遊戲用 postMessage 溝通：送出 `awake`／`spot`／`exit`／`lang`，接收 `cardTaken`／`say`／`voice`／`lang`。**角色跟著大廳**：s0 讀 `window.GAME_SETTINGS.gender`（male／female／cat），把 `window.ROOM_WHO` 寫進打包的房間（預覽用 `?who=female`）；男生用錄好的英文配音、女生用大廳女聲且比較多話、貓咪只會喵但字幕是貓的想法，還可以跳上床。`room-male/female/cat.html` 是由 room-cell.html 複製出來的單獨預覽檔，改 room-cell.html 後要重新產生。build 會用 `<!-- INLINE-TEXT:… AS 變數 -->` 把房間打包進 game.html。舊版 `room-interactive.html`／`room-game.html`／`tools/patch-room.mjs` 已不再使用。
- **場景 1 咖啡廳 3D 版（2027-01-02）**：組員 2 上傳了 `assets/s1petcafe/scene1-digient-cat-cafe.html`（約 25 MB，跟公園同一套打包：three.js r188＋內嵌幾何，可以 WASD／搖桿自由走動，有自己的劇情、回憶影片 `ye.film`、印章卡，結尾後門跳到 `scene2-cooling-basin-park.html`）。組員要求：**空間要像參考圖一樣寬敞、可以有兩層樓、以 html 的建模為主、人物自由走動**；回憶動畫要保留我們現在的版本（s1-pet-cafe.html 的老 DV 即時 3D，還沒換進去）。做法同公園：**不要直接編輯打包檔**，`node tools/patch-cafe.js` 插掛鉤（import map、`window.__cafe`、走路範圍 `window.__cafeB`、每格呼叫 `window.__cafeF(dt)`、`<script src="cafe-public.js">`，可重複執行；不能用 type="module"，file:// 會擋），加的東西寫在 `assets/s1petcafe/cafe-public.js`。原本的店 x -7.5～7.5、y -14（街道入口）～0（後門），天花板 4.2 m；右牆 x=7.5 在 y -10.1～-4.65 開口（牆和圓角是整條的長三角形，用 `clipSlab` 在開口範圍裁掉、貼圖座標內插，開口外保留原本的牆；牆上貓跳台和畫框刪掉）→ **玻璃圓頂大廳**（圓心 `HALL.c` (15.55,-7.375)、半徑 8.5，玻璃直牆 6.2 m＋圓頂到 11 m，外面另蓋一層天空，因為原檔背景全景圖往上看是灰色的）、**二樓環形陽台** 4.2 m（內緣半徑 5.9，中間挖空種一棵大樹）、**弧形樓梯**（`STAIR`，角度 -150°→-75°，-75～-60 是平台）；走路高度由 `surfaces()`／`pick()` 算（樓梯上只有樓梯面，高過 2.35 m 才能從底下走過），欄杆用區域切換擋。桌椅和坐著的客人是**從原檔幾何複製**（`SETS`／`PLACE`，同材質同烘焙貼圖，shader 裡加 modelMatrix；npc 要拿掉 `#define NPC`），靠玻璃那圈用 `along: true` 讓椅子順著弧線排，陽台內側留 1 m 走道可以繞一圈。新東西都不進原檔的地板倒影（`noMirror`）。劇情位置都還在原本的店裡沒動。測試：`__cafeDbg.go(x,y,樓層高度,朝向,俯仰)`、`sim`、`walkTo`、`walkReal(點列)`（真的逐格走，麻糬跟隨要用這個）、`pickToy()`、`cats()`（無頭瀏覽器按鍵沒反應；原檔劇情有台詞時點擊會被忽略，測試要等 `__dbg.st().busy` 變 false）。
  - **逗貓棒（2027-01-02 組員要求）**：摸完麻糬不再出現「低頭看看桌子底下」「撿起」按鈕，改成地上的逗貓棒發光＋「舊逗貓棒」圓點，**直接點就撿起來**（之後原檔的 Kx→Qx 自動接下去），印章後也自動站起來；做法是換掉原檔的 `Xn`（底部按鈕，`__cafe.v` 可讀寫原檔的劇情函式和狀態）。撿起後**一直拿在手上**（自己做的木棍＋物理線＋褪色毛線球、少一顆鈴鐺，跟著轉頭和滑鼠晃，往下看毛線球會拖在地上），直到離開咖啡廳。**劇本台詞全保留，只有 d1「你想要這個嗎？」從撿起後移到後門**：走到後門（原本的 b4 按鈕改成走到就觸發）→ 轉向麻糬說 d1 → 麻糬叼走逗貓棒 → 原本的 w1～w3。
  - **貓被吸引**：新大廳一樓兩隻、二樓一隻、原本店裡一隻（用原檔的 `Sh` 做、推進 `ra` 讓原檔負責動畫），加上麻糬和橘貓；毛線球離地 0.8 m 內、6.5 m 內就跑過來撲（`catBrain`），毛線球不動 6 秒會玩膩坐著看；黑貓維持原檔的「不理人」。橘貓是原檔沿跳台固定順序跳，被吸引時就地改寫 `af` 路線讓它往逗貓棒跳，玩完一跳一跳回去。
  - **蹲下來跟貓玩**（組員要求視角低一點）：拿著逗貓棒、3.5 m 內有貓在追、站著不動 0.6 秒 → 眼睛慢慢降到 0.95 m（`CAM.crouch`），第一次會出提示；蹲著走超過 35 cm、貓都不玩了 2.5 秒、或按 C 就站起來（站起來後 3～8 秒內不自動再蹲）；電腦可以按 C 自己蹲；樓梯上不蹲。蹲下時棍子放平一點，貓跟玩家保持 0.8 m（站著 0.55 m），才不會擠在鏡頭前。
  - **麻糬跟隨**：第 5 階段等原檔站起來的動畫打開 `Wh` 後接手，沿著玩家走過的路（trail）跟，會進大廳、上下樓梯；落後 16 m 以上直接追上。
  - **回憶影片：用原檔自己的影片**（組員 2027-01-02 試過我們的老 DV 3D 版後，說原檔那版比較好）。老 DV 版還留在 `cafe-memory.js`，預設關閉：`cafe-public.js` 的 `USE_DV_MEMORY = true`＋在 patch-cafe.js 載入 cafe-memory.js 才會用。
  - **已接進 game.html（2027-01-02）**：`scenes/s1-pet-cafe.html` 改成用 iframe 載入 3D 咖啡廳（照片版拿掉了）。build 用 `<!-- INLINE-TEXT:… AS S1_CAFE_HTML -->`、`S1_CAFE_JS` 把咖啡廳檔和 cafe-public.js 打包（game.html 因此約 25 MB），s1 再把 `<script src="cafe-public.js">` 換成打包好的程式、轉成 Blob 網址。postMessage：咖啡廳送 `{cafe:'ready'|'objective'|'relic'|'stamp'|'exit'}`，遊戲回 `{cafe:'lang'}`、`{cafe:'revisit'}`（要等收到 ready 才送，cafe-public.js 等 3D 載完才開始聽）。在遊戲裡會藏起咖啡廳自己的中文／EN、小印章、印章卡，改用引擎的印章橫幅；遺物用引擎新加的 `g.relic({silent:true, name})`（只記進集章卡、不跳視窗）；場景設 `zoom: false`。結尾「進入場景 2」→ `flags.mochi`、`done_s1` → `goto('s2')`。**再訪**：不重播劇情，推門後直接第 5 階段自由走動、麻糬不在，走到後門就回街區。
- （舊）場景 1 咖啡廳照片版已經不用了：原本 `assets/s1petcafe/` 的三張圖（`s1-front.jpg`、`s1-back.jpg`、`s1-mochi.jpg`）當成三個 `.view`，圖還留著。試過投影到 3D 讓它能自由走動，但變形太嚴重，組員不要。只有回憶影片（老 DV）是即時 3D。**照片不能自由走動**（一張照片只有一個視角，一走就變形）；要像 s0 一樣走動，只能把場景做成真正的 3D 模型。
- **場景 3 記憶輸出終端（2027-01-02 接進遊戲）**：組員 6 上傳了 `assets/s3.memory/scene3-mind-uploading-terminal.html`（約 6 MB，同一套打包，原檔名有「 (1)」，改名了，因為 build 的 INLINE-TEXT 路徑不能有空白和括號）。劇情、台詞（`window.A.lines`：n1～n3、c1～c3、q1/q2、y1～y3、k0～k2、e1～e3）、童年回憶影片、巨型螢幕上的 YES/NO、印章動畫全在原檔裡，**照企劃 prompt 做好了，不要改劇本**。`node tools/patch-memory.js`（可重複執行）只插 5 小段：主程式前面載入 `memory-game.js`，撿相機 → `__memRelic`、印章動畫 `N_` → `__memStamp`、上傳黑屏跑完 → `__memReset`（取代跳到 room-interactive.html）、「進入下一站：搭車」→ `__memExit`（取代跳到 scene4…html）；另外依組員要求**拿掉進門後底部的「先看看地上的東西／直接走到巨大電腦前」兩個按鈕**，改成自己走過去：相機 3.2 m 內、巨大電腦 7.5 m 內才出現圓點，點圓點等於原本的按鈕（其他按鈕 b2、b4、b5 照舊）。memory-game.js 只在 iframe 裡才定義這些函式，單獨打開原檔還是照原本跳頁。語言用網址 `#lang=zh|en` 傳進去（原檔主程式一開始讀 `localStorage['room-lang']`，橋接先寫好）；遊戲裡藏起原檔的中文／EN 和左上角小印章。`scenes/s3-memory.html` 照 s1 用 iframe＋Blob；印章用引擎新加的 `g.stamp(3, {silent:true})`（原檔自己有印章動畫），上傳 → **不提示會回家**（組員要求）：patch 把 y3「正在回到這一天的開始」改成「Goodbye. / 再見。」（舊配音的鍵改名 y3old 不播），讓玩家以為這關結束了；y1～y3 跑完後 `__memReset` 讓黑屏的字 2.6 秒暗掉（強制休眠）、全黑停一下才送 reset → `g.resetLoop({quiet:true})`（引擎新選項：不顯示「記憶已上傳」也不顯示載入畫面，清空後直接 `goto('s0', {mode:'wake', fast:true})`，在房間裡睜眼），不上傳結尾 → `done_s3` → **直接 `goto('s4')`**（prompt 的轉場按鈕是「進入下一站：搭車」）；再訪從頭走一次，結尾回街區。彩蛋 k0 由原檔自己用 localStorage `uploaded` 記。印章名稱改成企劃的「老相機膠捲微光章」（engine.js STAMPS；s0 房間檔裡的 STAMPS 清單還是舊名，屬於 s0）。
- **場景 4 飛天車（2027-01-02 接進遊戲）**：組員 5 上傳了 `assets/s4.flying_car/scene4-frictionless-skyway.html`（約 6 MB，跟 s3 同一套打包），劇情照企劃 prompt 的 5 個點擊做好了（台詞在 `window.A.lines`：s1、l1、d1 假按鈕「請求繞道」、s2、l2、x1（s3 撿過相機才說，讀 localStorage `relic-camera`）、r1～r4 舊公車票、s3、e1、e2），**不要改劇本**；下一站在原檔裡是旅館。`node tools/patch-car.js`（可重複執行）插：主程式前面載入 `car-public.js`、摸門縫 `j_` → `__carRelic`、印章 `W_` → `__carStamp`、結尾 → `__carExit`、主程式最後 `__carInit({...})` 交出場景 `Ot`、鏡頭 `xt`、`Ko`（畫布貼圖）、`Ns`（原檔的發光材質）、`Mesh/Plane/V3`、`Qn`（擋風玻璃系統提醒）、`stage`、`busy`、`line`、`route`（r0/ra/rl）、`audio`、`look(yaw,pitch)`、`G_`（頂端提示）。座標 z 朝上，鏡頭坐左座 (-0.4, 0, 1.14)、朝 +y，左邊車窗 x≈-1.0（窗口高 0.85～1.4 m），右邊是車門。組員要求：**玻璃本身就是觸控螢幕、最前方是系統提醒**（原檔的 Qn）→ 擋風玻璃整片可以點（點到的地方亮漣漪、貼一張窗外地點的標註，都是「非停靠點」）；**左側車窗下半部是服務螢幕**（玩家一個人坐左邊，右側不做），可以左右滑動換頁：餐點、飲品（熱豆漿「沿途無供應點」呼應遺物）、音樂（播放清單、上一首／暫停／下一首、等化器，音樂用 WebAudio 即時合成，系統說話時變小聲；最後一首「晚霞（舊錄音）」不能播）、座艙（溫度、開關、鎖住的目的地）；強制降落（route `rl`）時螢幕顯示「娛樂與服務已暫停」、音樂停。螢幕是 1280×720 畫布貼圖，點擊用射線打到平面換算 uv，按在螢幕上不會轉頭。還沒用過時螢幕上有「左側螢幕」白點＋一次頂端提示。`scenes/s4-flying-car.html` 同 s3 用 iframe＋Blob、`#lang=`；遊戲 ← relic／stamp（`silent`）／exit → `done_s4` → `goto('s5')`。測試：`__carDbg.tap(u,v)`、`__carDbg.tapGlass([u,v])`、`__carDbg.S.page`、`__carDbg.music`；無頭 Chrome 只有約 2 fps，動畫要等久一點才截圖。
- **場景 5 未來旅館（2027-01-02 接進遊戲）**：組員 4 上傳了 `assets/s5.hotel/scene5-future-hotel.html`（約 7 MB，同一套打包，程式沒有壓成一行，變數名還是壓縮過的）和完整企劃 `小說文類期末.pdf`（5-1 大廳《守則／解答之書》、5-2 廁所、5-3 房間衣櫃暗角的紙條；台詞全在 `window.A.lines`，**照企劃做好了，不要改劇本**）。`node tools/patch-hotel.js`（可重複執行）只插 import map、掛鉤 `window.__hotel`（`v` 可以讀寫原檔的劇情函式和狀態，對照表在 patch-hotel.js 註解）、`<script src="hotel-public.js">`。組員要求加的都在 `hotel-public.js`：**衣櫃隨時能開關**（中間兩扇拉門 cd1/cd2，`off.y ±0.722`；早上的劇情照舊，晚上開著的話睡覺黑畫面時自動關好）、**床可以躺**（躺下看得到天花板正對枕頭的鏡頭，「起床」回來）、**書桌前補椅子**（白色椅殼＋金屬腳，有碰撞）、**床頭櫃上的萬能按鈕** 🥚 The Machine Stops（燈光、音樂、窗戶、早餐、服務人員；躺著也能按）、**廁所鏡子照得到自己**（three.js Reflector 取代原檔的假反射，只在廁所裡才畫；人物跟街區一樣用 Michelle／Soldier，只在鏡子那次繪製時顯示，貓咪角色也用人）、**字幕不顯示 emoji**（MutationObserver 清 `#sub`；書本、牆上螢幕的 emoji 是旅館的「過量 Emoji」設定，保留）。新加的圓點要在旅館載完前 push 進 `Pd`。座標 z 朝上：房間 x -3～2.3、y 40.4～46；門 (1.2, 39.9)、書桌沿南牆 x<0.1、床 x<-0.45 y>43.75、床頭櫃 (-0.37, 45.86) 高 0.6、衣櫃東牆 x≈2.5、廁所 x<-3.2、鏡子 x=-5.868。`scenes/s5-hotel.html` 同 s1 用 iframe＋Blob；旅館 → 遊戲：ready、objective（依劇情階段 `Kt` 自動送）、relic（泛黃的手寫便條紙，silent）、stamp（第 5 枚，遊戲裡藏起旅館自己的印章卡）、exit → 回街區旅館門口；遊戲 → 旅館：lang（含性別 who）、revisit（**再訪**：推門後直接在早上的房間、外套已掛好，可以走動，按「退房」回街區）。測試：`__hotelDbg.room(x,y,朝向,俯仰,階段)`、`spots()`、`click(圓點名稱)`、`acts()`、`act(按鈕文字)`；無頭 Chrome 偶爾會停住動畫，測試時在頁面放一個 setInterval 比較穩。
- 場景 2 生態公園：組員 3 上傳了完整的 3D 版 `assets/s2park/scene2-cooling-basin-park.html`（約 24 MB，three.js r188 打包＋內嵌幾何，程式是壓縮過的，有自己的劇情台詞、瓶子遺物、印章卡、麻糬跟隨）。**不要直接編輯這個檔**：`node tools/patch-park.js` 只在裡面插三小段（import map、掛鉤 `window.__park`、`<script src="park-public.js">`，可重複執行），要加的東西都寫在 `assets/s2park/park-public.js`，改它不用重跑 patch。`window.__park` 提供 `ve` 場景、`ye` 相機、`Ot` 玩家位置、`Kr` 原本的地面高度、`data`（原檔場景資料，`cl` 是灌木叢橢球）、`me`、`ts`、`busy`、`lang`、`audio`、`wrapWalk(f)`、`wrapGround(f)`（壓縮後的變數名，組員重新打包要重新對照）。原檔幾何是 0~1 整數，用 `lo + position * sz` 還原成公尺，`nm.w` 是材質編號（park：14 soil、15 樹幹、16 岩石）。座標公尺、z 朝上，棧道 x -2.5～2.4、y 0～25，左邊 x < -3.5 是草坡。方向（2027-01-02 組員要求）：公園要像**國家公園**，是很多人來玩的公共空間 → 男生用 `readyplayer.me.glb`（換衣褲色、補短髮）、女生用 `Michelle.glb`（在 shader 裡把螢光黃褲子、橘耳機換成低飽和色），動畫借 Soldier 的 Idle/Walk（臀部那一軌不套用）；**草坡是一大片可以走的草坪**（y≈12.4 的石階入口，在原檔樹籬挖出開口；`LAWN` 範圍內的矮灌木直接從原檔幾何刪掉：要「整叢」判斷（相連的葉子歸成一叢、葉叢 instance 歸到最近的 cl 橢球），貼地、不到 2.2 m、旁邊沒有真樹幹（同一格地面附近和 2.5 m 以上都有樹皮）的才刪，另外逐片刪掉離地 1.5 m 以下且附近沒樹幹的葉子；不要用「離地幾公尺以下全刪」，會把樹冠切一半變成挖空的怪樹，shader 也用高度圖貼圖再擋一次；坡上有一條跟著地形一階一階往上的石階步道 `HILL_STEPS`，踩上去高度是那一階的高度）；長椅、咖啡座、園燈、野餐；動物：擬真貓狗（多層殼做毛，同 street.html）、牽繩柴犬、機器狗、長椅上的機器貓。**跟動物互動**：按 C 或右下角「蹲下」按鈕（只降主角鏡頭：包過的 Kr 在參數剛好是 Ot 時減去蹲下高度），蹲著時附近沒人牽的動物會走過來坐在面前；**直接點動物本身（或麻糬）就能互動**（把動物投影到畫面比對點擊位置；太遠會自動走過去；滑鼠指到會轉頭看你），也可以點白點（原檔 .spot 樣式）或按 E 摸摸 → 自動蹲下、鏡頭對準、貓瞇眼呼嚕、機器狗跳＋嗶嗶、機器貓歪頭、牽狗的人停下來說可以摸；字幕用原檔的 #sub（台詞在 PET_LINES／OWNER_LINE）；只有快步衝過去貓才會跑開；**遊客會閃開主角，一直往人身上擠超過 0.25 秒對方會生氣**（頭上泡泡＋哼聲，台詞在 `ANGRY`）。**麻糬**：原本配音把 Mochi 念得像 matcha，有 Mochi 的三句（start／glitch／pet）用 Edge 神經語音 en-US-ChristopherNeural（+12Hz，語速依原句調）重念，放在 `assets/s2park/voice/`，執行時用 `Object.defineProperty` 蓋過原檔的 `Wr`（原本的聲音不是 Edge 語音，找不到完全一樣的）；說到麻糬的台詞鏡頭會用緩動曲線轉向麻糬（start／glitch 1.8 秒，stop／pet 整句；leave 不管，原檔會自己轉回出口），摸麻糬和 leave 那段自動蹲下，礦坑裡也能蹲；平常點麻糬會蹲下摸牠（台詞 MOCHI_PET），礦坑裡點麻糬等於按原檔的「摸摸麻糬」。接進 game.html 時 voice 資料夾也要打包。全部清單在 `park-public.js` 開頭（PEOPLE／BENCHES／CAFE／PICNIC／LAMPS／STAIRS／ANIMALS）。公園起點的咖啡廳維持組員原本的樣子（試過改成 s1 的白色室內，組員說改回原樣）。石階和長椅避開 (-2.8, 11) 的樹幹。地下礦坑那段沒有人。**效能**：原檔本身就很重（葉叢約 120 萬三角形，水面倒影整個場景再畫一次），我們加的東西要節制：看不到／太遠的人和動物不畫也不更新動畫、遠的每 3 格更新一次、6 m 外不進倒影（onBeforeRender 把 drawRange 設 0）、動物 6 m 外收掉毛、牙齒不畫；量測用 `__park.renderer.info`。原檔麻糬閃爍後殘留 25% 的故障雜訊，組員覺得像當機 → 降到 7%。**已接進 game.html**：`scenes/s2-eco-park.html` 跟 s1 一樣用 iframe（INLINE-TEXT 打包公園檔＋park-public.js，把 `<script src="park-public.js">` 換成打包好的程式，配音用外層的 `window.S2_VOICES` 資料網址）；公園 → 遊戲 postMessage：ready、relic（撿瓶子，引擎有 silent 才記）、stamp（第 2 枚）、exit（回街區公園正門）；遊戲 → 公園：lang；遊戲裡會藏起公園自己的語言按鈕和結尾畫面。測試：Chrome DevTools Protocol 開頁面，`__dbg.go(階段,x,y,朝向,俯仰)` 擺相機、`__dbg.sim(dx,dy,步數)` 模擬走路（無頭瀏覽器按鍵沒反應）、`__dbg.walkmap()` 印出草坡哪裡能走。
- **語言、角色只在大廳選一次**：場景和 3D 頁面裡**不要再放**中文／EN 或性別切換按鈕，一律讀 `window.GAME_SETTINGS`（iframe 讀 `parent.GAME_SETTINGS`，單獨打開時讀大廳存在瀏覽器的 `fw-settings`；都沒有就英文＋男生）。測試用網址參數 `?lang=zh&who=cat`。
- **中英雙語**：語言由大廳（lobby）選，存在 `window.GAME_SETTINGS.lang`（預設英文）。中文只換字幕，配音一律英文。場景 0 的台詞、按鈕、熱點名稱、集章卡說明、最終提問都有中英兩版；英文配音在 `assets/home/voice/*.mp3`。
- 寫實畫面來自 AI 生圖。新增或修改場景時，也要同步更新 `assets/PROMPTS.md`：英文提示詞、統一畫風後綴、檔名、要放的熱點清單。
- 圖片放 `assets/`，在場景裡寫 `../assets/檔名`，build 時會自動打包。建議每張壓到 1 MB 以內。
- 換了照片之後，熱點位置要重新對準：預覽模式按 **E** 拖曳圓圈，把面板上的 `style` 複製回場景檔。

## 螢幕比例與手機（2027-01-01 組員要求）

- 畫面**填滿整個視窗，不留黑邊**（`#stage` 100vw × 100dvh）。內容以 16:9 為基準：`.layer` 和沒有照片的 `.view` 放在置中的 16:9「cover」框裡，視窗比例不同時裁掉邊緣；被裁出畫面的熱點由 `clampHotspots()` 推回來。不要改回固定 16:9。
- 電腦、平板、手機（**橫拿、直拿都要能玩**，組員要求）：視窗比 16:9 窄時（直向手機、4:3 平板）可以左右轉頭——觸控是手指拖曳、滑鼠是移到邊邊（`engine.js` 的 `lookBy`／`setPan`，插圖和熱點一起用 `--pan-x` 移動；有照片的場景改動鏡頭 `cam.mx`）。拖過的那一下不算點擊。第一次進場景會提示「← 左右滑動，看看四周 →」。直向手機（`max-aspect-ratio: 1/1` 且寬 ≤ 640px）有直向版介面：選項直排、回憶畫面上下排、集章卡 3 欄；高度 ≤ 520px（手機橫拿）用精簡介面；`viewport-fit=cover` 加 safe-area 內縮避開瀏海；`#stage` 是 `touch-action: none`（拖曳＝轉頭），會捲動的面板要設 `pan-y`。
- **介面尺寸一律用 `var(--u)` 的倍數**（`engine.css` 開頭定義：1920×1080 ≈ 20px、1366×768 ≈ 14px、手機 13～14px），按鈕、字、間距、熱點圓點都跟著它一起縮放，比例才協調。不要再寫固定 px 或 `cqw` 的字級（大廳 `lobby.html` 也一樣）。貼近右邊的熱點標籤會自動翻到左邊（`.flip`）；轉頭模式下滑出畫面的熱點會先藏起來（`.off`）；熱點不會壓在標題和集章卡上。
- **字幕**（引擎的 `#dialog` 和 s0 房間的 `#sub` 同一套規則）：一行放得下時置中；要換行時左右對齊、最後一行靠左（`text-align: justify; text-align-last: left`），組員覺得比置中好讀。手機上字幕比電腦小一點（約 `1.02～1.05 × --u`）。
- 新增介面元素時，要在手機橫拿（844×390）和直拿（390×844）兩種尺寸檢查不會重疊，例如選項出現時字幕要往上移。
- 無頭瀏覽器的視窗有最小寬度（約 500px），拍直向手機要把頁面放進 `width:390px;height:844px` 的 iframe 再截圖（iframe 的頁面要跟外框放在同一個資料夾，file:// 才讀得到）。
- 截圖測試：`msedge --headless=new --window-size=844,390 --virtual-time-budget=9000 --screenshot=<png> <file:///…>`，圖放 scratchpad。要注入測試程式碼進 game.html 時，插在**最後一個** `</body>`（房間是內嵌字串，裡面也有 `</body>`）。
- **3D iframe 場景（s1～s3）要走完整段劇情**：`--virtual-time-budget` 會卡在載入（貼圖解碼是真實時間），`--timeout` 也不會等。改用 `--remote-debugging-port=9333 --enable-unsafe-swiftshader` 開著，再用 Node 24 內建的 WebSocket 連 CDP，真實時間等、定時 `Page.captureScreenshot`。file:// 下 Blob iframe 算不同來源，測試程式要讀 iframe 的 `__dbg` 得加 `--disable-web-security --user-data-dir=<scratchpad 資料夾>`。直向手機用 `Emulation.setDeviceMetricsOverride {width:390,height:844,mobile:true}`，就不用 iframe 外框。

## 課堂文本彩蛋對照（目前已使用）

- The Lifecycle of Software Objects：Digients、Blue Gamma 口號、Jax、Marco & Polo、回溯（rollback）3 天、摩擦係數
- Atlas of AI：冷卻水、礦坑、算力中心
- The Machine Stops：旅館 VASHTI、唯一的按鈕、《使用說明》書；**場景 0 家裡整體以它的居住艙為設計參考**（組員指定）：模擬外景的圓窗螢幕、天花板無光源柔光、按鈕面板、機器低鳴、會傳出機器聲音的銅喇叭。這些都在 `assets/home/room-cell.html` 裡，位置用房間座標（公尺）調整
- The Tale of the Omega Team：PROMETHEUS 導航、Omega 工作室
- The Fable of the Dragon-Tyrant：往龍山的列車
- The Truth of Fact, the Truth of Feeling：REMEM
- How We Became Posthuman：Moravec 傳輸協定、「身體只是資訊的載具」
- The Bicentennial Man：NDR-114 雕木頭、機器人三大法則

## 公開連結（GitHub Pages）

repo 是 public，Pages 從 main 根目錄發佈（有 `.nojekyll`）。push 後約一分鐘，同一個連結就會更新，不用重發。

- 完整遊戲：https://zerookt.github.io/novel.g1/game.html
- 劇情與世界觀：https://zerookt.github.io/novel.g1/
- 單一場景：`https://zerookt.github.io/novel.g1/scenes/<檔名>.html`，目前有 `s0-home`、`s1-pet-cafe`、`s2-eco-park`、`s3-memory`、`s4-flying-car`、`s5-hotel`、`s6-factory`

場景檔用相對路徑讀 `../src/`、`../assets/`，所以 `src/`、`assets/` 必須一起 commit，單一場景連結才能動。新增場景檔時，回覆裡給使用者它的公開連結。要確認連結活著：`Invoke-WebRequest -Method Head <網址>` 回 200。

## 目前的工作方式

組員要求**一次改一小步**，每步給使用者確認後才往下。2027-01-01 已開始統整 game.html：大廳接在開頭，所有場景的出口都接回街區（見上面的「遊戲流程」）。commit／push 只在使用者要求時做。

## 改完之後一定要做

1. `node build.js`，確認沒有錯誤，也沒有「缺少 SCENE 標記」。
2. 用瀏覽器打開改過的場景檔預覽；有改到串接的話，打開 `game.html` 走完整個流程（包含 s3 上傳記憶 → 重置、s0 最終提問兩種答案）。
3. commit 前先 `git pull`，因為 GitHub Action 可能已經推了新的 game.html。本機的 `game.html` 不要 commit（push 後 Action 會重新合併）；pull 前用 `git stash push -- game.html` 暫存，之後再還原。PowerShell 5.1 的 commit 訊息裡有雙引號時會把參數切壞，要先把訊息寫成檔案再 `git commit -F`。
4. push 之後，把改過的場景的公開連結給使用者。
