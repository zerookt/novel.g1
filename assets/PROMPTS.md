# 場景圖片：AI 生圖提示詞

**畫風基準：`assets/home/`（場景 0 家裡）。** 之後每個場景都要做出跟它一樣的質感：
寫實的即時渲染、陰天柔和的自然光、偏灰藍的低飽和調色、有使用痕跡的材質（磨損的木頭、剝落的油漆、污漬）、
廣角鏡頭的輕微變形、邊緣有一點色差、明顯的底片顆粒、很深的暗角、淺景深、安靜甚至有點憂鬱的氣氛。
**未來感要「落地」**：科技是寫實地存在於日常裡，不要霓虹燈、不要賽博龐克、不要卡通感。

生好的圖片**照下面的檔名**放進 `assets/`，遊戲就會自動換成寫實畫面（還沒有圖的場景會先用插圖代替）。

## 怎麼生圖

- **最好的做法**：把 `assets/home/scene1-default.png` 或 `scene2-room.png` 當成參考圖一起上傳，跟 AI 說「照這張圖的畫風、光線和調色」，再貼上提示詞。
- **ChatGPT／Gemini**：先說「請生成一張寬幅橫向 16:9 的圖片」，再貼上提示詞。
- **Midjourney**：在提示詞最後加上 `--ar 16:9 --style raw`（可以用 `--sref` 指定參考圖）；遺物照片改成 `--ar 1:1`。
- 提示詞用英文，生圖效果比較好。中文說明是給你們看的，不用貼。
- 第一人稱畫面可以帶到「自己的身體」，例如手、灰色毛衣的袖子，就跟家裡那幾張一樣，這樣主角才會一致。
- 生好後先到 https://squoosh.app 壓縮成 **JPG、寬 2560px 左右、1 MB 以內**，不然 game.html 會太大。
- 放好圖之後：在瀏覽器打開自己的場景檔 → **按 E** → 把圓點拖到照片上對應的東西 → 把下方顯示的 `style="left:..;top:.."` 複製貼回場景檔。

## 統一畫風（每一張場景圖都要接在提示詞最後面）

```
photorealistic first-person point of view, Unreal Engine 5 real-time render, soft overcast natural daylight, muted desaturated grey-teal color grade, lived-in worn materials with scuffs stains and chipped paint, 24mm wide-angle lens with slight barrel distortion, subtle chromatic aberration at the edges, heavy film grain, dark vignette, shallow depth of field, quiet melancholic atmosphere, grounded realistic near future, no neon, no cyberpunk, no text, no watermark
```

---

## 場景 0｜家裡（已完成，組員 1）

`assets/home/` 裡是組員做的 3D 房間（`room-interactive.html`）和參考截圖，遊戲直接使用這個 3D 房間。
另外還需要一張結局圖：

### `end-world.jpg`｜結局：美麗世界
我們現在的世界：有陽光、有溫度。這張是對比，所以光線要比其他場景溫暖明亮，但一樣要寫實。
```
A warm sunny late afternoon in an ordinary present-day neighborhood, golden sunlight streaming between old apartment buildings and trees, a quiet street with bicycles and potted plants on balconies, soft lens flare, gentle breeze in the leaves, warm natural color grade, photorealistic, Unreal Engine 5, 24mm lens, subtle film grain, hopeful and nostalgic mood, no text, no watermark
```

## 場景 1｜數位寵物咖啡廳（組員 2）

### `s1-cafe.jpg`
熱點：數位寵物（小狗、小貓、兩隻熊貓、銅色小機器人）、菜單板、角落的失物招領箱、通往公園的後門。
```
First-person view standing inside a small quiet café in the near future, worn wooden tables and chairs, soft grey daylight from a large window, a few translucent softly glowing holographic digital pets resting on the tables and counter: a small dog, a cat, two identical pandas sitting together and a little copper robot on the counter, the holograms look subtle and realistic not cartoonish, a menu board on the left wall, an old espresso machine on the counter, a small cardboard lost-and-found box on the floor in the corner, a back door with a round window showing a park outside, my hand in a grey knit sweater sleeve visible at the bottom edge
```

## 場景 2｜生態公園（組員 3）

### `s2-park.jpg`
表面漂亮、其實水很髒。熱點：全像噴泉、告示牌、混濁的水池、裸露的管線、礦坑入口、遠方的旅館。
```
First-person view standing in a high-tech ecological park at dusk built to cool a giant data center, a pale holographic fountain made of faint blue light, slim metal solar trees, but the pond in the foreground is murky yellow-green with an oily sheen, cracked dry ground revealing rusty exposed pipes, an old abandoned mine entrance with rotting wooden support beams on the right, a small metal information sign near the fountain, a massive grey data center with steaming cooling towers in the background, a small hotel building with a few warm windows far on the right, overcast purple-grey sky
```

## 場景 3｜未來旅館（組員 4）

### `s3-hotel.jpg`
沒有任何人。熱點：牆上唯一的按鈕、歡迎螢幕、天花板的攝影機、床頭的書、床頭櫃抽屜、窗外的月亮、門。
```
First-person view standing inside a minimalist fully automated zero-contact hotel room at night, clean but slightly worn white and pale grey surfaces, a perfectly made bed, a single softly glowing round button on the wall, a small dark welcome screen on the wall, a dome security camera with a tiny blue light on the ceiling, a white bedside table with a drawer and a thick book on top, a large window showing a full moon over a quiet city, cold moonlight, sterile and silent, eerily perfect, nobody around
```

## 場景 4｜飛天車（組員 5）

### `s4-car.jpg`
坐在副駕駛座的第一人稱。熱點：STOP 按鈕、改變路線按鈕、方向盤的位置（沒有方向盤）、窗外城市、廣告看板、右邊的座椅口袋。
```
First-person view from the passenger seat inside a fully autonomous flying car, worn grey fabric seats, there is no steering wheel only a smooth covered panel, a dashboard with a small navigation display, a red STOP button and a route button, a seat-back pocket on the right, my knees and hands in grey sweater sleeves visible at the bottom, through the windshield a vast grey city seen from above at early morning with other flying cars moving in orderly lanes, a large floating advertisement billboard, a distant dark mountain on the horizon, hazy overcast light
```

## 場景 5｜記憶輸出區塊（組員 6）

### `s5-memory.jpg`
熱點：中間的上傳座椅、上方大螢幕、伺服器機櫃、左邊終端機、地上的拍立得。
```
First-person view standing in a cold data center corridor, long rows of server racks with small blinking status lights fading into the distance, in the center a white reclining memory upload chair under a pale vertical beam of light with a thin glowing ring above it, a large screen hanging above the chair, light haze on the floor, a small terminal on the left, a single faded polaroid photo lying on the floor on the right, clinical cold blue-grey light, lonely atmosphere
```

## 場景 6｜機器人工廠（組員 7）

### `s6-factory.jpg`
熱點：牆上的海報、輸送帶、角落雕木頭的舊機器人、置物架上的手套、前景的工作台、出口大門。
```
First-person view standing in a huge robot assembly factory, dim orange-grey light through high dirty windows, large worn robotic arms, a long conveyor belt carrying identical humanoid robots with dark eyes, a workbench in the foreground with a half-assembled robot and scattered parts, my hands in grey sweater sleeves resting on the bench, a metal shelf on the left with an old pair of cotton work gloves, a faded safety poster on the wall, a giant exit gate with worn yellow and black hazard stripes on the right, an old scratched robot sitting in the corner quietly carving a piece of wood
```

---

## 遺物照片（可選，1:1 正方形）

遺物照片會出現在「發現遺物」視窗和回憶畫面裡。沒有的話會顯示 emoji。
這幾張要有「過去」的感覺，所以**不用**上面的統一畫風，改接這一段：

```
nostalgic analog film photograph, warm sepia tones, soft natural window light, shallow depth of field, close-up still life, slightly faded, heavy film grain, no text, no watermark
```

| 檔名 | 提示詞 |
|---|---|
| `s1-relic.jpg` | An old chewed-up and deformed dog toy, worn and torn fabric, lying on a wooden floor |
| `s2-relic.jpg` | A glass bottle filled with crystal clear stream water, with an old yellowed handwritten paper label |
| `s3-relic.jpg` | A crumpled handwritten hotel note paper, ink smudged by water, one word crossed out |
| `s4-relic.jpg` | A crumpled old paper bus ticket, soft and worn, printed with a station name |
| `s5-relic.jpg` | A faded polaroid photo with blurry, bleeding edges, the people in it barely recognizable |
| `s6-relic.jpg` | A pair of oil-stained cotton work gloves, patched and hand-stitched many times |
