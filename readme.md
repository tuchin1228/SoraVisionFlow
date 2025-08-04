# SoraJS - 圖像轉影片 AI 工具

此專案為 Sora模型與GPT-4o模型整合範例，結合視覺理解能力和 Sora 影片生成技術，透過 AI 分析圖像內容並創造出相關的高品質影片。

## 功能概述

- **圖像分析**：使用 Azure OpenAI 的 GPT-4o 模型分析上傳的圖像，生成詳細的文字描述
- **影片生成**：基於圖像分析結果，使用 Azure OpenAI 的 Sora 模型生成相關的短片
- **雲端儲存**：利用 Azure Blob Storage 安全地儲存和管理上傳的圖像

## 技術架構

- **前端**：純 JavaScript 應用，Node.js 環境運行
- **雲服務**：
  - Azure OpenAI Service (GPT-4o 與 Sora 模型)
  - Azure Blob Storage
- **資料流程**：
  1. 本地圖像上傳至 Azure Blob Storage
  2. GPT-4o 分析圖像內容
  3. Sora 模型根據分析結果生成影片
  4. 下載並儲存生成的影片

## 前置需求

- Node.js (v14 或更高版本)
- Azure 帳戶與以下服務:
  - Azure OpenAI 服務 (需要有 GPT-4o 和 Sora 的存取權限)
  - Azure Blob Storage 帳戶

## 安裝步驟

1. 克隆此專案至本地:
   ```
   git clone <專案儲存庫URL>
   cd SoraJS
   ```

2. 安裝必要的套件:
   ```
   npm install
   ```

3. 設定環境變數:
   
   創建 `.env` 檔案，填入以下設定:
   ```
   AZURE_OPENAI_ENDPOINT=<你的Azure OpenAI端點>
   AZURE_OPENAI_API_KEY=<你的API金鑰>
   AZURE_OPENAI_GPT_DEPLOYMENT=<GPT-4o部署名稱>
   AZURE_OPENAI_SORA_DEPLOYMENT=<Sora部署名稱>
   AZURE_STORAGE_CONNECTION_STRING=<Azure Blob Storage連接字串>
   ```

4. 準備 Azure Blob Storage:
   - 在你的 Azure Blob Storage 帳戶中創建一個名為 `sorademo` 的容器

## 使用方法

1. 在程式中設定要處理的圖像路徑:
   ```javascript
   const imagePath = '你的圖像路徑';
   ```

2. 執行程式:
   ```
   npm start
   ```

3. 程式會執行以下流程:
   - 上傳圖像到 Azure Blob Storage
   - 使用 GPT-4o 分析圖像並生成描述
   - 使用 Sora 根據描述生成影片
   - 將影片儲存為 `output.mp4`

## 程式結構說明

- **uploadToAzureBlob 函數**: 負責將圖像上傳至 Azure Blob Storage 並返回公開 URL
- **describeImage 函數**: 呼叫 GPT-4o API 分析圖像並生成詳細描述
- **generateVideoFromImage 函數**: 使用 Sora API 根據描述生成影片
- **Main 函數**: 協調整個流程的執行

## 重要參數設定

- 影片尺寸: 480x480 像素
- 影片長度: 5 秒
- 儲存名稱: output.mp4

## 注意事項

- 請確保您有足夠的 Azure OpenAI 配額，特別是 Sora 模型的使用權限
- 確保 Azure Blob Storage 容器設定為公開存取，否則 GPT-4o 無法讀取圖像


---

*本專案僅供學習與研究使用，請確保您的使用符合 Azure OpenAI 服務條款。*
