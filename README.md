# 薑餅屋聖誕工坊 (Christmas Sandbox)

輕鬆上手的 3D 聖誕薑餅屋裝飾沙盒，可選擇 5 種屋型並自由擠上立體糖霜、貼滿糖果、擺放庭院節慶道具與切換日夜氛圍。

> 公開網頁入口：[`index.html`](./index.html)（適用 GitHub Pages 直接託管）。  
> 開箱即用：**單一離線網頁檔** [`christmas-sandbox.html`](./christmas-sandbox.html)，完整內嵌 Three.js 與網頁圖示，無需伺服器與網路，在電腦上用瀏覽器雙擊即可開始創作。

---

## 特色功能

- **5 種屋型樣式**：經典小屋、雙層洋房、童話尖塔、迷你木屋、空白雪地。
- **立體擠花糖霜**：支援 3 種粗細與 10 種色票，可在屋頂、牆面或雪地直接拖曳畫出立體圓潤糖霜。
- **雙分頁道具列（21 種裝飾與庭院道具）**：
  - **糖果裝飾（10 種）**：軟糖、薄荷糖、糖球、愛心糖、星星糖、彩糖粒、拐杖糖、棒棒糖、聖誕花圈（可掛牆或立放）、聖誕襪（可掛牆或立放）。
  - **庭院道具（11 種）**：聖誕樹、薑餅人（可貼牆或立於雪地，支援鈕扣配色）、雪人（支援圍巾配色）、禮物盒（支援盒身配色）、復古路燈（夜晚自動發光）、馴鹿（夜晚紅鼻微亮）、雪橇、聖誕老人、小松樹、積雪木柵欄（端點自動吸附）、蒸氣小火車。
- **給我驚喜**：一鍵隨機在屋頂與雪地布置糖果與庭院道具（包含禮物盒、路燈與隨機主視覺道具），並支援復原／重做。
- **環境與氛圍**：
  - **日夜光影切換**：晴朗冬日與溫馨聖誕夜（含窗戶暖光、正面補光與路燈照明）。
  - **3 種色調風格**：暖金、繽紛、冰雪。
  - **4 段飄雪強度**：關閉、微雪、中雪、大雪。
- **首次進入歡迎引導與 1 分鐘操作範例**：第一次開啟網頁時會先詢問是否觀看 1 分鐘導覽影片或直接開始創作（不強制自動播放），重新整理或下次造訪不再主動跳出；之後可隨時點擊右上角「`▶`」按鈕或「`?`」選單手動開啟，支援暫停、跳過、YouTube 風格拖曳進度條，且不影響已儲存作品。
- **保存與拍照**：
  - 作品自動存入瀏覽器 `localStorage`，並支援匯出／匯入獨立格式 `.json` 作品檔。
  - 內建 PNG 拍照留念，輸出含右下角典雅年份浮水印。

---

## 操作說明

| 操作 | 功能 |
|---|---|
| 左鍵點擊 | 放置裝飾／橡皮擦移除 |
| 左鍵拖曳 | 環繞旋轉 3D 視角（糖霜模式為繪製糖霜） |
| 右鍵拖曳 | 環繞旋轉 3D 視角 |
| 中鍵拖曳 / `Shift` + 右鍵拖曳 | 平移視角 |
| 滑鼠滾輪 / 雙指縮放 | 拉近／拉遠視角 |
| `Q` / `E` / `R` | 旋轉庭院道具預覽角度（`-15°` / `+15°` / `+45°`） |
| `Ctrl+Z` / `Ctrl+Y` | 復原 / 重做 |
| `Esc` | 關閉彈出選單 |

---

## 專案結構與資料格式

- `index.html`：GitHub Pages 公開部署入口檔（與 `christmas-sandbox.html` 由 `build.ps1` 同步產生）。
- `christmas-sandbox.html`：已內嵌 Three.js（r147）與網頁圖示的單一離線執行檔。
- `.nojekyll`：停用 GitHub Pages 的 Jekyll 處理，確保靜態資源直接發布。
- `assets/favicon.png`：網頁圖示與分享縮圖原始檔。
- `build.ps1`：將 `vendor/three.min.js`、`assets/favicon.png`、`src/template.html` 與 `src/js/*.js` 打包為 `index.html` 與 `christmas-sandbox.html` 的建置腳本。
- `src/js/00-schema.js`：獨立的作品資料格式（`christmas-sandbox-scene` v1），包含 `meta`、`environment`、`camera` 與結構化 `items`。
- `src/js/01-textures.js`：程序化材質（薑餅焦邊與氣孔、糖霜光澤、糖粒、薄荷螺旋、雪地微晶、松針、針織紋理、發光玻璃）。
- `src/js/02-collision.js`：3D 複合碰撞引擎（OBB 15 軸 SAT、球體、圓柱體）。
- `src/js/03-scene-core.js`：場景渲染、日夜雙環境貼圖、燈光主題、雪地底盤與飄雪系統。
- `src/js/04-models-house.js`：薑餅屋樣式、門窗、糖霜、糖果與基礎庭院模型。
- `src/js/05-models-tree-snowman.js`：擴充聖誕樹與雪人模型庫。
- `src/js/06-models-props.js`：完整 10 種庭院與掛牆道具模型（禮物盒、復古路燈、馴鹿、雪橇、聖誕老人、小松樹、積雪木柵欄、聖誕花圈、聖誕襪、蒸氣小火車）。
- `src/js/07-history-storage.js`：復原／重做、自動儲存與 JSON 匯出／匯入。
- `src/js/08-app.js`：主互動控制器與介面綁定。
- `src/js/09-onboarding-tour.js`：首次進入的 1 分鐘操作範例播放器（虛擬游標、步驟重點提示、進度條跳轉與友善結尾卡片）。

---

## 素材與圖示來源

- 網頁圖示：[Santa gift icons created by Bahu Icons - Flaticon](https://www.flaticon.com/free-icon/santa-gift_17110248)（作者：[Bahu Icons](https://www.flaticon.com/authors/bahu-icons)）。
