// 直接操作版本 - 避免复杂的通信

console.log('商品信息提取器 - Direct Content Script loaded');

// 检测当前页面
function detectPlatform() {
    const hostname = window.location.hostname;

    if (hostname.includes('taobao.com')) {
        return '淘宝';
    } else if (hostname.includes('tmall.com')) {
        return '天猫';
    }
    return '未知';
}

// 检测页面类型
function detectPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    if (url.includes('item.taobao.com') || pathname.includes('/item.htm')) {
        return '商品详情页';
    } else if (url.includes('search') || url.includes('q=')) {
        return '搜索结果页';
    } else if (url.includes('cart') || pathname.includes('/cart')) {
        return '购物车';
    } else if (url.includes('home') || pathname === '/' || pathname === '/index.html') {
        return '首页';
    } else if (url.includes('detail.tmall.com')) {
        return '天猫商品详情页';
    } else if (url.includes('list') || url.includes('category')) {
        return '商品列表页';
    } else if (url.includes('user') || url.includes('member')) {
        return '用户中心';
    } else if (url.includes('ai.m.taobao.com')) {
        return 'AI助手页面';
    } else {
        return '其他页面';
    }
}

// 提取商品信息
function extractProductInfo() {
    const platform = detectPlatform();

    if (platform === '未知') {
        alert('当前页面不是淘宝或天猫，不支持提取');
        return;
    }

    const data = {
        platform: platform,
        url: window.location.href,
        title: document.title,
        timestamp: new Date().toISOString(),
        pageType: detectPageType()
    };

    // 提取商品标题
    const titleSelectors = [
        '.tb-main-title',
        '[data-spm="title"]',
        'h1[data-title]',
        '.tb-detail-hd h1',
        'h1',
        '.item-title h1',
        '.main-title',
        '.title',
        'title'
    ];

    for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            data.productTitle = element.textContent.trim();
            break;
        }
    }

    // 如果没找到，尝试从页面标题中提取
    if (!data.productTitle && document.title) {
        const pageTitle = document.title;
        // 移除常见的网站后缀
        data.productTitle = pageTitle.replace(/-淘宝网$/, '').replace(/-天猫Tmall\.com$/, '').replace(/-tmall\.com天猫$/, '').trim();
        if (data.productTitle) {
            data.dataSource = '页面标题';
        }
    }

    // 清理已提取的标题，移除网站后缀
    if (data.productTitle) {
        data.productTitle = data.productTitle.replace(/-tmall\.com天猫$/, '').replace(/-淘宝网$/, '').replace(/-天猫Tmall\.com$/, '').trim();
    }

    // 提取价格信息
    data.priceInfo = extractPriceInfo();

    // 提取销售信息
    data.salesInfo = extractSalesInfo();

    // 提取图片信息
    data.imagesInfo = extractImagesInfo();

    // 提取店铺信息
    data.shopInfo = extractShopInfo();

    // 提取规格参数
    data.specifications = extractSpecifications();

    // 提取商品ID
    data.productId = extractProductId();

    // 提取品牌信息
    data.brandInfo = extractBrandInfo();

    // 提取评价信息
    data.reviewInfo = extractReviewInfo();

    return data;
}

// 提取价格信息
function extractPriceInfo() {
    const priceInfo = {
        currentPrice: 0,
        originalPrice: 0,
        currency: 'CNY',
        symbol: '¥'
    };

    // 当前价格选择器
    const currentPriceSelectors = [
        '.tb-rmb-num',
        '.tm-price-cur .tm-price-num',
        '.tm-price .tm-price-num',
        '.tm-price-cur',
        '.notranslate',
        '.price .tb-price-num',
        '.price-num',
        '.c-price .price-num',
        '.J_price .price',
        '.tm-price .tm-num',
        '.tm-price-panel .tm-price-cur .tm-price-num',
        '.tm-fcs-panel .tm-price-cur .tm-price-num',
        '.tm-price-cur .tm-price-text',
        '.tm-promo-price .tm-price-num',
        '.tm-price .tm-cur-price'
    ];

    for (const selector of currentPriceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const priceText = element.textContent.replace(/[^\d.]/g, '');
            const price = parseFloat(priceText);
            if (!isNaN(price) && price > 0) {
                priceInfo.currentPrice = price;
                break;
            }
        }
    }

    // 原价选择器
    const originalPriceSelectors = [
        '.tm-price-ori',
        '.tm-price .tm-price-ori',
        '.price-original',
        '.tm-price-panel .tm-price-ori',
        '.tm-fcs-panel .tm-price-ori',
        '.tm-price-original',
        '.line-price',
        '.tm-price .tm-ori-price'
    ];

    for (const selector of originalPriceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const priceText = element.textContent.replace(/[^\d.]/g, '');
            const price = parseFloat(priceText);
            if (!isNaN(price) && price > 0) {
                priceInfo.originalPrice = price;
                break;
            }
        }
    }

    return priceInfo;
}

// 提取销售信息
function extractSalesInfo() {
    const salesInfo = {};

    // 月销量
    const monthlySalesSelectors = [
        '.tm-count',
        '.tm-ind-sellCount .count',
        '[data-spm="sellCount"]',
        '.sell-count',
        '.deal-cnt',
        '.sales-count'
    ];

    for (const selector of monthlySalesSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const text = element.textContent.replace(/[^\d]/g, '');
            const count = parseInt(text);
            if (!isNaN(count) && count > 0) {
                salesInfo.monthlySales = count;
                break;
            }
        }
    }

    // 评分
    const ratingSelectors = [
        '.tm-rate-score',
        '.rate-score',
        '.score-average',
        '.tm-rate-panel .score',
        '.score-num'
    ];

    for (const selector of ratingSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const text = element.textContent.replace(/[^\d.]/g, '');
            const rating = parseFloat(text);
            if (!isNaN(rating) && rating > 0) {
                salesInfo.rating = rating;
                break;
            }
        }
    }

    // 评价数量
    const reviewCountSelectors = [
        '.tm-rate-counter',
        '.rate-counter',
        '.reviews-count a',
        '.tm-rate-panel .counter',
        '.comment-count'
    ];

    for (const selector of reviewCountSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const text = element.textContent.replace(/[^\d]/g, '');
            const count = parseInt(text);
            if (!isNaN(count) && count > 0) {
                salesInfo.reviewCount = count;
                break;
            }
        }
    }

    return salesInfo;
}

// 提取图片信息
function extractImagesInfo() {
    const imagesInfo = {};

    // 主图
    const mainImageSelectors = [
        '#J_ImgBooth',
        '.tb-booth img',
        '.tm-img-booth img',
        '.main-img img',
        '.product-main-img img'
    ];

    for (const selector of mainImageSelectors) {
        const element = document.querySelector(selector);
        if (element && element.src) {
            imagesInfo.mainImage = element.src;
            break;
        }
    }

    // 图片画廊
    const gallerySelectors = [
        '#J_UlThumb img',
        '.tb-thumb img',
        '.tm-img-thumb img',
        '.gallery img',
        '.product-gallery img'
    ];

    const galleryImages = [];
    document.querySelectorAll(gallerySelectors.join(',')).forEach(img => {
        if (img.src && img.src !== imagesInfo.mainImage) {
            galleryImages.push(img.src);
        }
    });

    if (galleryImages.length > 0) {
        imagesInfo.gallery = galleryImages.slice(0, 10); // 最多10张
    }

    return imagesInfo;
}

// 提取店铺信息
function extractShopInfo() {
    const shopInfo = {};

    // 店铺名称
    const shopNameSelectors = [
        '.tb-shop-name a',
        '.shop-name a',
        '.slogo a',
        '.tm-shop-name a',
        '.shop-link a'
    ];

    for (const selector of shopNameSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            shopInfo.name = element.textContent.trim();
            if (element.href) {
                shopInfo.url = element.href;
            }
            break;
        }
    }

    return shopInfo;
}

// 提取规格参数
function extractSpecifications() {
    const specifications = [];

    // 属性列表
    const specSelectors = [
        '#J_AttrUL',
        '.attributes-list',
        '.props-list',
        '.spec-list',
        '.product-attributes'
    ];

    for (const selector of specSelectors) {
        const element = document.querySelector(selector);
        if (element) {
            const items = element.querySelectorAll('li');
            items.forEach(li => {
                const text = li.textContent.trim();
                if (text && text.includes('：') || text.includes(':')) {
                    specifications.push(text);
                }
            });
            break;
        }
    }

    return specifications;
}

// 提取商品ID
function extractProductId() {
    // 从URL参数中提取
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');
    if (id) {
        return id;
    }

    // 从页面元素中提取
    const productIdSelectors = [
        '[data-id]',
        '.item-id',
        '.product-id'
    ];

    for (const selector of productIdSelectors) {
        const element = document.querySelector(selector);
        if (element) {
            const id = element.getAttribute('data-id') || element.textContent.trim();
            if (id) {
                return id;
            }
        }
    }

    return null;
}

// 提取品牌信息
function extractBrandInfo() {
    const brandInfo = {};

    const brandSelectors = [
        '.brand-name',
        '.product-brand',
        '.tm-brand',
        '.item-brand'
    ];

    for (const selector of brandSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            brandInfo.name = element.textContent.trim();
            break;
        }
    }

    return brandInfo;
}

// 提取评价信息
function extractReviewInfo() {
    const reviewInfo = {};

    // 好评率
    const goodRateSelectors = [
        '.tm-rate-percent',
        '.rate-percent',
        '.good-rate',
        '.positive-rate'
    ];

    for (const selector of goodRateSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
            const text = element.textContent.replace(/[^\d.]/g, '');
            const rate = parseFloat(text);
            if (!isNaN(rate)) {
                reviewInfo.goodRate = rate;
                break;
            }
        }
    }

    return reviewInfo;
}

// 下载JSON文件
function downloadJSON(data) {
    const jsonData = {
        version: "1.0",
        metadata: {
            scrapeTime: new Date().toISOString(),
            platform: data.platform,
            url: data.url,
            pageTitle: data.title,
            dataSource: data.dataSource || 'DOM元素',
            userAgent: navigator.userAgent,
            pageType: data.pageType || '未知页面'
        },
        product: {
            // 基本信息
            basic: {
                id: data.productId || null,
                title: data.productTitle || '未知商品',
                currency: "CNY",
                symbol: "¥"
            },

            // 价格信息
            price: data.priceInfo || {
                currentPrice: 0,
                originalPrice: 0,
                currency: 'CNY',
                symbol: '¥'
            },

            // 销售信息
            sales: data.salesInfo || {},

            // 图片信息
            images: data.imagesInfo || {},

            // 店铺信息
            shop: data.shopInfo || {},

            // 规格参数
            specifications: data.specifications || [],

            // 品牌信息
            brand: data.brandInfo || {},

            // 评价信息
            reviews: data.reviewInfo || {},

            // 页面信息
            page: {
                type: data.pageType || '未知页面',
                hostname: window.location.hostname,
                pathname: window.location.pathname
            }
        }
    };

    const jsonString = JSON.stringify(jsonData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `products_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    console.log('JSON文件已下载');
    alert('数据提取完成！文件已下载');
}

// 创建一个浮动按钮（备用操作方式）
function createFloatingButton() {
    if (document.getElementById('scraper-float-btn')) {
        return; // 避免重复创建
    }

    const button = document.createElement('div');
    button.id = 'scraper-float-btn';
    button.innerHTML = '🛒 提取数据';
    button.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 10px 15px;
        border-radius: 8px;
        cursor: pointer;
        z-index: 10000;
        font-size: 14px;
        font-weight: bold;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        transition: all 0.3s ease;
    `;

    button.addEventListener('mouseenter', () => {
        button.style.transform = 'translateY(-2px)';
        button.style.boxShadow = '0 6px 16px rgba(0,0,0,0.4)';
    });

    button.addEventListener('mouseleave', () => {
        button.style.transform = 'translateY(0)';
        button.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
    });

    button.addEventListener('click', () => {
        const data = extractProductInfo();
        if (data) {
            downloadJSON(data);
        }
    });

    document.body.appendChild(button);
    console.log('浮动按钮已创建');
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(createFloatingButton, 2000); // 延迟2秒创建
    });
} else {
    setTimeout(createFloatingButton, 2000);
}

// 导出给开发者工具使用
window.directScraper = {
    detectPlatform,
    extractProductInfo,
    downloadJSON,
    createFloatingButton
};

console.log('页面平台检测:', detectPlatform());

// 立即添加调试功能到全局
window.debugScraper = {
    // 分析页面元素
    analyzePage: function() {
        console.log('=== 页面分析开始 ===');
        console.log('页面标题:', document.title);
        console.log('页面URL:', window.location.href);

        // 查找所有包含价格的元素
        console.log('\n=== 价格相关元素 ===');
        const allElements = document.querySelectorAll('*');
        const priceElements = [];
        allElements.forEach(el => {
            const text = el.textContent || '';
            if (text.match(/[¥$]\s*\d+/) || text.match(/\d+\.\d+/) || text.match(/[0-9]+元/)) {
                const rect = el.getBoundingClientRect();
                priceElements.push({
                    element: el,
                    text: text.trim(),
                    selector: getSelector(el),
                    className: el.className,
                    id: el.id,
                    visible: rect.width > 0 && rect.height > 0
                });
            }
        });

        console.log('找到的价格元素:', priceElements);

        // 查找销量相关元素
        console.log('\n=== 销量相关元素 ===');
        const salesKeywords = ['月销', '销量', '已售', '付款', '笔'];
        const salesElements = [];
        allElements.forEach(el => {
            const text = el.textContent || '';
            if (salesKeywords.some(keyword => text.includes(keyword))) {
                salesElements.push({
                    element: el,
                    text: text.trim(),
                    selector: getSelector(el),
                    className: el.className,
                    id: el.id
                });
            }
        });
        console.log('找到的销量元素:', salesElements);

        return { priceElements, salesElements };
    },

    // 手动测试选择器
    testSelector: function(selector) {
        const element = document.querySelector(selector);
        console.log(`测试选择器 "${selector}":`, element ? {
            found: true,
            text: element.textContent.trim(),
            className: element.className,
            id: element.id
        } : { found: false });
        return element;
    }
};

// 生成元素选择器
function getSelector(element) {
    if (element.id) {
        return '#' + element.id;
    }

    if (element.className) {
        let selector = '.' + element.className.split(' ').join('.');
        if (selector === '.' || selector === '..') {
            selector = element.tagName.toLowerCase();
        }
        return selector;
    }

    return element.tagName.toLowerCase();
}

// 添加调试功能
window.debugScraper = {
    // 分析页面元素
    analyzePage: function() {
        console.log('=== 页面分析开始 ===');
        console.log('页面标题:', document.title);
        console.log('页面URL:', window.location.href);

        // 查找所有包含价格的元素
        console.log('\n=== 价格相关元素 ===');
        const allElements = document.querySelectorAll('*');
        const priceElements = [];
        allElements.forEach(el => {
            const text = el.textContent || '';
            if (text.match(/[¥$]\s*\d+/) || text.match(/\d+\.\d+/) || text.match(/[0-9]+元/)) {
                const rect = el.getBoundingClientRect();
                priceElements.push({
                    element: el,
                    text: text.trim(),
                    selector: getSelector(el),
                    className: el.className,
                    id: el.id,
                    visible: rect.width > 0 && rect.height > 0
                });
            }
        });

        console.log('找到的价格元素:', priceElements);

        // 查找销量相关元素
        console.log('\n=== 销量相关元素 ===');
        const salesKeywords = ['月销', '销量', '已售', '付款', '笔'];
        const salesElements = [];
        allElements.forEach(el => {
            const text = el.textContent || '';
            if (salesKeywords.some(keyword => text.includes(keyword))) {
                salesElements.push({
                    element: el,
                    text: text.trim(),
                    selector: getSelector(el),
                    className: el.className,
                    id: el.id
                });
            }
        });
        console.log('找到的销量元素:', salesElements);

        return { priceElements, salesElements };
    },

    // 手动测试选择器
    testSelector: function(selector) {
        const element = document.querySelector(selector);
        console.log(`测试选择器 "${selector}":`, element ? {
            found: true,
            text: element.textContent.trim(),
            className: element.className,
            id: element.id
        } : { found: false });
        return element;
    }
};

// 生成元素选择器
function getSelector(element) {
    if (element.id) {
        return '#' + element.id;
    }

    if (element.className) {
        let selector = '.' + element.className.split(' ').join('.');
        if (selector === '.' || selector === '..') {
            selector = element.tagName.toLowerCase();
        }
        return selector;
    }

    return element.tagName.toLowerCase();
}