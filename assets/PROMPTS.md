# 場景圖片：AI 生圖提示詞

生好的圖片**照下面的檔名**放進 `assets/` 資料夾，遊戲就會自動換成寫實畫面（還沒有圖的場景會先用插圖代替）。

## 怎麼生圖

- **ChatGPT／Gemini**：把提示詞整段貼上，前面加一句「請生成一張寬幅橫向的圖片」。
- **Midjourney**：在提示詞最後加上 `--ar 21:9 --style raw`（遺物照片改成 `--ar 1:1`）。
- 提示詞用英文，生圖效果比較好，也比較穩定。中文說明是給你們看的，不用貼。
- **場景圖越寬越好**（21:9 最好，至少 16:9），多出來的部分會變成可以「轉頭」看的範圍。
- 生好後先到 https://squoosh.app 壓縮成 **JPG、寬 2560px 左右、1 MB 以內**，不然 game.html 會太大。
- 放好圖之後：在瀏覽器打開自己的場景檔 → **按 E** → 把發光的圓圈拖到照片上對應的東西 → 把下方顯示的 `style="left:..;top:.."` 複製貼回場景檔。

## 統一畫風（每一張都要接在提示詞最後面）

```
photorealistic, cinematic AAA open-world video game screenshot, Unreal Engine 5, ray-traced global illumination, volumetric light, 35mm lens, subtle film grain, rich color grading, high detail, first-person point of view, no people, no text, no watermark
```

---

## 場景圖

### `s0-wake.jpg`｜場景 0 家裡：躺在床上睜開眼（組員 1）
躺在床上看天花板的第一人稱畫面，邊緣有一點枕頭和被子。
```
First-person view lying on my back in bed, looking straight up at the ceiling of an unfamiliar futuristic apartment bedroom, early morning, soft golden sunrise light streaming in from a window at the side and slowly moving across a smooth curved ceiling with a thin glowing light strip, edge of a white pillow and a soft blanket visible at the bottom of the frame, slightly hazy dreamy atmosphere, dust particles floating in the light
```

### `s0-room.jpg`｜場景 0 家裡：坐起來看見房間（組員 1）
坐在床邊往前看。熱點：左邊牆上的新聞螢幕、中間的大窗戶、床、床頭櫃上的白色卡片、右邊的門。
```
First-person view sitting on the edge of a bed in a minimalist futuristic apartment bedroom at sunrise, a huge floor-to-ceiling window in the center showing a sprawling futuristic megacity with glass skyscrapers and orderly lanes of flying cars in a pink and orange sky, a wall-mounted holographic news screen on the left wall, a small bedside table next to the bed with a single blank white card lying on it, a sleek closed door on the right with a soft pink edge light, warm sunlight on the floor
```

### `end-world.jpg`｜結局：美麗世界（組員 1）
我們現在的世界：有陽光、有溫度。這張不用第一人稱。
```
A warm sunny afternoon in the present-day real world, rolling green hills and a small peaceful town with red-roofed houses, trees moving in the breeze, golden sunlight with lens flare, clear blue sky with soft clouds, birds in the sky, nostalgic, gentle and hopeful mood, wide landscape
```

### `s1-cafe.jpg`｜場景 1 數位寵物咖啡廳（組員 2）
熱點：數位寵物（小狗、小貓、兩隻熊貓、銅色小機器人）、菜單板、角落的失物招領箱、通往公園的後門。
```
Interior of the coziest café in a futuristic city at evening, translucent glowing holographic digital pets everywhere: a small dog, a cat, two identical pandas sitting together, and a little copper robot sitting on the counter, warm wood furniture mixed with pink and teal neon light, a large neon sign on the back wall, a chalkboard-style digital menu board on the left, an espresso machine on the counter, a small cardboard lost-and-found box in the corner on the floor, an arched back door with a round window showing a glowing park outside
```

### `s2-park.jpg`｜場景 2 生態公園（組員 3）
表面漂亮、其實水很髒。熱點：全像噴泉、告示牌、混濁的水池、裸露的管線、礦坑入口、遠方的旅館。
```
A high-tech ecological park at dusk built to cool a giant data center, a beautiful holographic fountain made of glowing blue light, futuristic solar trees, but the pond in the foreground is murky yellow-green with an oily sheen, the ground is cracked revealing rusty dry exposed pipes, an old abandoned mine entrance with wooden support beams on the right, a massive data center with steaming cooling towers in the background, a small hotel building with warm windows far on the right, orange and purple sunset sky
```

### `s3-hotel.jpg`｜場景 3 未來旅館（組員 4）
沒有任何人。熱點：牆上唯一的按鈕、歡迎螢幕、天花板的攝影機、床頭的書、床頭櫃抽屜、窗外的月亮、門。
```
A minimalist fully automated zero-contact hotel room at night, pristine white and pale blue surfaces, a perfectly made platform bed, a single glowing round button on the wall, a small dark welcome screen on the wall, a dome security camera with a blue light on the ceiling, a white bedside table with a drawer and a thick book on top, a huge window showing a full moon over a glittering city, sterile and silent, eerily perfect, nobody around
```

### `s4-car.jpg`｜場景 4 飛天車（組員 5）
坐在副駕駛座的第一人稱。熱點：STOP 按鈕、改變路線按鈕、方向盤的位置（沒有方向盤）、窗外城市、廣告看板、右邊的座椅口袋。
```
First-person view from the passenger seat inside a fully autonomous flying car cockpit, there is no steering wheel only a smooth covered panel, a dashboard with a holographic navigation display, a large red STOP button and a glowing route button, a seat-back pocket on the right, flying high above a neon megacity at dawn, other flying cars moving in perfect lanes, a giant floating holographic advertisement billboard, a distant dark mountain on the horizon, sense of speed
```

### `s5-memory.jpg`｜場景 5 記憶輸出區塊（組員 6）
熱點：中間的上傳座椅、上方大螢幕、伺服器機櫃、左邊終端機、地上的拍立得。
```
A cold blue data center corridor with endless rows of server racks covered in blinking LEDs converging to a vanishing point, in the center a sleek white futuristic memory upload chair under a vertical beam of light with a glowing halo ring floating above it, a large screen hanging above the chair, light fog on the floor, a small terminal on the left side, a single faded polaroid photo lying on the floor on the right, clinical and lonely atmosphere
```

### `s6-factory.jpg`｜場景 6 機器人工廠（組員 7）
熱點：牆上的海報、輸送帶、角落雕木頭的舊機器人、置物架上的手套、前景的工作台、出口大門。
```
A huge robot assembly factory, orange industrial lighting through high smoggy windows, large robotic arms, a long conveyor belt carrying identical humanoid robots with dark eyes, a workbench in the foreground with a half-assembled robot and scattered parts, a metal shelf on the left with an old pair of cotton work gloves, a faded safety poster on the wall, a giant exit gate with yellow and black hazard stripes on the right, an old worn robot sitting in the corner quietly carving a piece of wood
```

---

## 遺物照片（可選，1:1 正方形）

遺物照片會出現在「發現遺物」視窗和回憶畫面裡。沒有的話會顯示 emoji。
這幾張要有「過去」的感覺，所以**不用**上面的統一畫風，改接這一段：

```
nostalgic analog film photograph, warm sepia tones, soft natural window light, shallow depth of field, close-up still life, slightly faded, no text, no watermark
```

| 檔名 | 提示詞 |
|---|---|
| `s1-relic.jpg` | An old chewed-up and deformed dog toy, worn and torn fabric, lying on a wooden floor |
| `s2-relic.jpg` | A glass bottle filled with crystal clear stream water, with an old yellowed handwritten paper label |
| `s3-relic.jpg` | A crumpled handwritten hotel note paper, ink smudged by water, one word crossed out |
| `s4-relic.jpg` | A crumpled old paper bus ticket, soft and worn, printed with a station name |
| `s5-relic.jpg` | A faded polaroid photo with blurry, bleeding edges, the people in it barely recognizable |
| `s6-relic.jpg` | A pair of oil-stained cotton work gloves, patched and hand-stitched many times |
