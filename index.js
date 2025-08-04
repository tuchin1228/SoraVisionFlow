/**
 * 使用 Azure OpenAI 和 Azure Blob Storage 實現圖像轉影片的工具
 * 
 * 此程式透過 Azure OpenAI GPT-4o 分析圖像內容，
 * 然後使用 Azure OpenAI Sora 模型將文字描述轉化為逼真的短片。
 * 整個過程中使用 Azure Blob Storage 作為圖像的暫存空間。
 */

// 引入必要的庫
import { BlobServiceClient } from '@azure/storage-blob'  // Azure Blob Storage 客戶端
import fs from 'fs';  // 文件系統操作
import dotenv from 'dotenv';  // 讀取環境變數
dotenv.config();  // 初始化環境變數

// Azure OpenAI 服務配置
const endpoint = process.env.AZURE_OPENAI_ENDPOINT;  // Azure OpenAI 服務端點
const apiKey = process.env.AZURE_OPENAI_API_KEY;  // API 密鑰
const gptDeploy = process.env.AZURE_OPENAI_GPT_DEPLOYMENT;  // GPT 部署名稱，例如 "gpt-4-vision-preview"
const soraDeploy = process.env.AZURE_OPENAI_SORA_DEPLOYMENT;  // Sora 部署名稱，例如 "sora"
const apiVersionVision = '2025-01-01-preview';  // Vision API 版本
const apiVersionVideo = 'preview';  // Video API 版本

// Azure Blob Storage 配置
const storageConnectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;  // 儲存體連接字串
const storageContainerName = 'sorademo';  // 容器名稱

/**
 * 將圖片上傳到 Azure Blob Storage 並獲取公開訪問 URL
 * @param {string} imagePath - 本地圖片的完整路徑
 * @param {string} fileName - 上傳到 Azure Blob 的檔案名稱
 * @returns {Promise<{url: string, fileName: string}>} - 包含公開 URL 和檔案名的物件
 */
async function uploadToAzureBlob(imagePath, fileName) {
    try {
        // 創建 Azure Blob 服務客戶端
        const blobServiceClient = BlobServiceClient.fromConnectionString(storageConnectionString);
        // 獲取指定容器的客戶端
        const containerClient = blobServiceClient.getContainerClient(storageContainerName);
        // 創建指定檔案名的 Blob 客戶端
        const blockBlobClient = containerClient.getBlockBlobClient(fileName);

        // 從本地路徑上傳檔案到 Blob 存儲
        await blockBlobClient.uploadFile(imagePath);


        // 獲取 Blob 的公開 URL，該 URL 不會過期
        const url = blockBlobClient.url;

        // 返回包含 URL 和檔案名的物件
        return { url, fileName };
    } catch (error) {
        // 如果上傳過程中發生錯誤，拋出包含詳細信息的錯誤
        throw new Error(`Azure Blob 上傳失敗: ${error.message}`);
    }
}

/**
 * 使用 Azure OpenAI GPT-4 Vision 模型分析圖像，生成詳細的描述
 * @param {string} imageUrl - 圖像的 URL，通常是 Azure Blob Storage 中的公開 URL
 * @returns {Promise<string>} - 返回 AI 生成的圖像詳細描述
 */
async function describeImage(imageUrl) {
    // 定義提示詞，指導 AI 模型如何分析圖像並生成詳細描述
    const prompt = `
        Please provide a richly detailed description of the following image, addressing all of these points:

        Main objects

        Color details (including any logos or markings)

        Object shapes

        Positions in the frame

        Motions and actions, rendered as vividly and realistically as possible

        Any notable features or distinguishing details
        `
    // 呼叫 Azure OpenAI 的 GPT-4o API
    const res = await fetch(
        `${endpoint}/openai/deployments/${gptDeploy}/chat/completions?api-version=${apiVersionVision}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': apiKey,
            },
            body: JSON.stringify({
                messages: [
                    // 系統指令，定義 AI 的角色
                    { role: 'system', content: 'You are an AI helpful assistant to analyse an image.' },
                    {
                        // 用戶指令，包含提示詞和圖像 URL
                        role: 'user',
                        content: [
                            {
                                type: "text",
                                text: prompt
                            },
                            {
                                // 將圖像 URL 傳給 API
                                type: "image_url",
                                image_url: {
                                    url: imageUrl
                                },
                            },
                        ],
                    },
                ]
            }),
        }
    );

    // 解析 API 回應
    const data = await res.json();

    // 返回 AI 生成的圖像描述，並移除首尾空白
    return data.choices[0].message.content.trim();
}



/**
 * 根據圖像描述使用 Azure OpenAI Sora 模型生成影片
 * 
 * @param {string} description - 由 GPT-4 Vision 生成的圖像詳細描述，作為 Sora 的提示詞
 * @returns {Promise<void>} - 成功時無返回值，失敗時拋出錯誤
 */
async function generateVideoFromImage(description) {
    // 步驟 1: 建立影片生成工作
    const createRes = await fetch(
        `${endpoint}/openai/v1/video/generations/jobs?api-version=${apiVersionVideo}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': apiKey,
            },
            body: JSON.stringify({
                prompt: description, // 使用 GPT 描述作為提示
                width: 480,          // 影片寬度設定為 480 像素
                height: 480,         // 影片高度設定為 480 像素
                n_seconds: 5,        // 生成 5 秒長的影片
                model: soraDeploy,   // 使用環境變數中指定的 Sora 模型
            }),
        }
    ).catch(error => {
        // 如果建立工作失敗，記錄錯誤並拋出
        console.error('❌ 影片生成工作建立失敗:', error);
        throw error;
    });

    // 解析 API 回應
    const createData = await createRes.json();
    console.log('🎬 Job created:', createData);

    // 步驟 2: 定期輪詢工作狀態，直到完成、失敗或被取消
    let status = createData.status;
    while (!['succeeded', 'failed', 'cancelled'].includes(status)) {
        // 等待 5 秒再進行下一次輪詢
        await new Promise(r => setTimeout(r, 5000));

        // 發送請求查詢工作狀態
        const statusRes = await fetch(
            `${endpoint}/openai/v1/video/generations/jobs/${createData.id}?api-version=${apiVersionVideo}`,
            { headers: { 'api-key': apiKey } }
        );

        // 解析狀態回應
        const statusData = await statusRes.json();
        status = statusData.status;
        console.log('⏳ Status:', status);

        // 步驟 3: 根據最終狀態執行相應操作
        if (status === 'succeeded') {
            // 生成成功，獲取生成結果
            const gen = statusData.generations[0];

            // 下載生成的影片
            const videoRes = await fetch(
                `${endpoint}/openai/v1/video/generations/${gen.id}/content/video?api-version=${apiVersionVideo}`,
                { headers: { 'api-key': apiKey } }
            );

            // 將影片內容轉換為二進制緩衝區
            const buffer = await videoRes.arrayBuffer();

            // 將緩衝區寫入本地檔案系統
            fs.writeFileSync('output.mp4', Buffer.from(buffer));
            console.log('✅ 影片已儲存為 output.mp4');
        } else if (status === 'failed') {
            // 生成失敗，記錄失敗原因
            console.error('❌ 影片生成失敗：', statusData.failure_reason);
        }
    }
}




/**
 * 主函數：整合圖像處理、分析和影片生成的完整流程
 * 使用立即執行函數（IIFE）模式，應用程序一啟動就立即執行
 */
(async function Main() {
    // 步驟 0: 準備圖像文件和名稱
    const imagePath = 'C:/Users/ChinWei/OneDrive - MTG/P500教育訓練&大學堂/20250826大學堂AI_Foundry/SoraJS/car.png'; // 本地圖片路徑

    // 生成基於時間戳的唯一文件名，避免文件名衝突
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `${timestamp}-image.jpg`;

    // 步驟 1: 將圖片上傳到 Azure Blob Storage
    const { url } = await uploadToAzureBlob(imagePath, fileName);
    console.log('圖像已上傳，URL:', url);

    // 步驟 2: 使用 GPT-4 Vision 分析圖像，生成詳細描述
    const response = await describeImage(url);
    console.log('圖像描述:', response);

    // 注釋掉的代碼：Base64 編碼功能目前未被使用
    // const base64Image = await imageToBase64(imagePath);
    console.log('使用的圖像 URL:', url);

    // 步驟 3: 使用 Sora 模型根據圖像描述生成影片
    // 注意：此處應只傳遞 response 參數，url 參數未在函數定義中使用
    await generateVideoFromImage(response);

}())