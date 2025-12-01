// 简化版Content Script - 用于测试基本功能

console.log('商品信息提取器 - Content Script loaded');

// 检查当前页面
function checkCurrentPage() {
    const hostname = window.location.hostname;
    const url = window.location.href;
    const pathname = window.location.pathname;

    console.log('页面检测详情:');
    console.log('- hostname:', hostname);
    console.log('- pathname:', pathname);
    console.log('- url:', url);

    // 更宽松的检测条件 - 支持更多URL格式
    let isTaobao = hostname.includes('taobao.com');
    let isTmall = hostname.includes('tmall.com');

    // 检查是否是商品相关页面（通过URL特征判断）
    const isProductPage = (
        url.includes('item.') ||
        pathname.includes('/item') ||
        url.includes('id=') ||
        url.includes('detail') ||
        document.querySelector('.tb-main-title, [data-spm="title"], .tb-detail-hd h1')
    );

    const result = {
        isSupported: isTaobao || isTmall, // 暂时支持所有淘宝/天猫页面进行测试
        platform: isTaobao ? '淘宝' : (isTmall ? '天猫' : '未知'),
        url: url,
        hostname: hostname,
        pathname: pathname,
        isTaobao: isTaobao,
        isTmall: isTmall,
        isProductPage: isProductPage
    };

    console.log('检测结果:', result);
    return result;
}

// 简单的数据提取
function extractBasicData() {
    const page = checkCurrentPage();

    if (!page.isSupported) {
        throw new Error('当前页面不支持提取');
    }

    const data = {
        url: window.location.href,
        title: document.title,
        platform: page.platform
    };

    // 尝试提取商品标题
    const titleSelectors = [
        '.tb-main-title',
        '[data-spm="title"]',
        'h1[data-title]',
        '.tb-detail-hd h1'
    ];

    for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            data.productTitle = element.textContent.trim();
            break;
        }
    }

    // 尝试提取价格
    const priceSelectors = [
        '.tb-rmb-num',
        '.tm-price-cur .tm-price-num',
        '.notranslate',
        '.price .tb-price-num'
    ];

    for (const selector of priceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const priceText = element.textContent.replace(/[^\d.]/g, '');
            const price = parseFloat(priceText);
            if (!isNaN(price)) {
                data.price = price;
                break;
            }
        }
    }

    return data;
}

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('Content Script received message:', message);

    try {
        switch (message.action) {
            case 'getProductPreview':
                const page = checkCurrentPage();
                if (page.isSupported) {
                    const data = extractBasicData();
                    sendResponse({
                        success: true,
                        data: {
                            title: data.productTitle || '未知商品',
                            price: data.price ? `¥${data.price}` : '未知价格'
                        }
                    });
                } else {
                    sendResponse({
                        success: false,
                        error: '当前页面不支持'
                    });
                }
                break;

            case 'startScraping':
                const scrapeData = extractBasicData();

                // 生成JSON数据
                const jsonData = {
                    version: "1.0",
                    metadata: {
                        scrapeTime: new Date().toISOString(),
                        platform: scrapeData.platform,
                        url: scrapeData.url
                    },
                    product: {
                        basic: {
                            title: scrapeData.productTitle || '未知商品',
                            price: scrapeData.price || 0,
                            currency: "CNY",
                            symbol: "¥"
                        }
                    }
                };

                // 生成文件名
                const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
                const filename = `products_${timestamp}.json`;

                // 保存到本地存储
                chrome.storage.local.get(['scrapedData'], (result) => {
                    const existingData = result.scrapedData || [];

                    const newDataItem = {
                        data: jsonData,
                        filename: filename,
                        format: 'json',
                        timestamp: new Date().toISOString(),
                        productTitle: jsonData.product.basic.title,
                        platform: jsonData.metadata.platform
                    };

                    existingData.push(newDataItem);

                    // 限制存储数量
                    if (existingData.length > 50) {
                        existingData.splice(0, existingData.length - 50);
                    }

                    chrome.storage.local.set({ scrapedData: existingData }, () => {
                        console.log('Data saved successfully');
                    });
                });

                // 直接下载JSON文件
                const jsonString = JSON.stringify(jsonData, null, 2);
                const blob = new Blob([jsonString], { type: 'application/json' });
                const url = URL.createObjectURL(blob);

                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);

                sendResponse({ success: true, data: jsonData });
                break;

            default:
                sendResponse({ success: false, error: 'Unknown action' });
        }
    } catch (error) {
        console.error('Message handling error:', error);
        sendResponse({ success: false, error: error.message });
    }

    return true; // 保持消息通道开放
});

// 页面加载完成后的初始化
console.log('页面检查:', checkCurrentPage());

// 导出给开发者工具使用（调试用）
window.testExtractor = {
    checkPage: checkCurrentPage,
    extractData: extractBasicData
};