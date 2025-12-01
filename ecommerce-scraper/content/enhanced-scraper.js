// 增强版数据提取器 - 支持列表页和详情页
console.log('增强版商品信息提取器 loaded');

// 检测平台
function detectPlatform() {
    const hostname = window.location.hostname;
    if (hostname.includes('taobao.com')) return '淘宝';
    if (hostname.includes('tmall.com')) return '天猫';
    return '未知';
}

// 检测页面类型
function detectPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    if (url.includes('item.taobao.com') || url.includes('detail.tmall.com') || pathname.includes('/item.htm')) {
        return '商品详情页';
    } else if (url.includes('search') || url.includes('q=') || pathname.includes('/search')) {
        return '搜索结果页';
    } else if (url.includes('list') || url.includes('category') || pathname.includes('/category')) {
        return '分类列表页';
    } else if (pathname === '/' || pathname === '/index.html' || url.includes('page.tmall.com')) {
        return '首页';
    } else if (url.includes('cart') || pathname.includes('/cart')) {
        return '购物车';
    } else if (url.includes('buy.tmall.com') || url.includes('buy.taobao.com')) {
        return '购买页面';
    } else {
        return '其他页面';
    }
}

// 通用选择器配置
const SELECTORS = {
    taobao: {
        listPage: {
            container: '.ItemsList, .grid-items, .item-list, .card-wrap',
            product: '.item, .product-item, .grid-item, .card',
            title: '.title a, .item-title a, .product-title a, h3 a, h4 a',
            price: '.price, .price-item, .cost, .rmb, .yuan',
            originalPrice: '.original-price, .line-price, .old-price',
            sales: '.sales, .deal-cnt, .count, .sold',
            image: '.pic img, .image img, .product-img img, .pic img',
            shop: '.shop, .store, .seller',
            link: 'a'
        },
        detailPage: {
            title: '.tb-main-title, [data-spm="title"], h1',
            price: '.tb-rmb-num, .notranslate, .price-current, .current-price',
            originalPrice: '.tb-price-ori, .original-price, .line-price',
            sales: '.tm-count, .deal-cnt, .sales-count',
            image: '#J_ImgBooth, .tb-booth img, .main-img img',
            shop: '.tb-shop-name a, .shop-name a',
            specifications: '#J_AttrUL, .attributes-list'
        }
    },
    tmall: {
        listPage: {
            container: '.ItemsList, .product-list, .grid-items',
            product: '.product, .item, .productItem',
            title: '.productTitle a, .title a, h3 a, h4 a',
            price: '.productPrice, .price, .tm-price',
            originalPrice: '.tm-price-ori, .old-price',
            sales: '.tm-count, .sales',
            image: '.productImg img, .pic img',
            shop: '.productShop, .store',
            link: 'a'
        },
        detailPage: {
            title: '.tb-detail-hd h1, .main-title',
            price: '.tm-price-cur .tm-price-num, .tm-price .tm-price-num',
            originalPrice: '.tm-price-ori',
            sales: '.tm-count, .tm-ind-sellCount .count',
            image: '.tm-img-booth img',
            shop: '.tm-shop-name a',
            specifications: '#J_AttrUL'
        }
    }
};

// 提取页面数据
function extractPageData() {
    const platform = detectPlatform();
    const pageType = detectPageType();

    if (platform === '未知') {
        throw new Error('不支持的网站');
    }

    const data = {
        platform,
        url: window.location.href,
        title: document.title,
        timestamp: new Date().toISOString(),
        pageType,
        products: []
    };

    if (pageType === '商品详情页') {
        const product = extractSingleProduct(platform);
        if (product) {
            data.products = [product];
        }
    } else if (pageType === '首页' || pageType === '搜索结果页' || pageType === '分类列表页') {
        const products = extractMultipleProducts(platform);
        data.products = products;
    }

    return data;
}

// 提取单个商品（详情页）
function extractSingleProduct(platform) {
    const selectors = SELECTORS[platform]?.detailPage || SELECTORS.taobao.detailPage;
    const product = {
        title: '未知商品',
        currentPrice: 0,
        originalPrice: 0,
        sales: 0,
        imageUrl: '',
        shopName: '',
        url: window.location.href
    };

    // 提取标题
    for (const selector of [selectors.title, 'h1', 'title']) {
        const element = document.querySelector(selector);
        if (element?.textContent?.trim()) {
            product.title = element.textContent.trim();
            break;
        }
    }

    // 提取价格
    const priceText = extractFirstText([
        selectors.price,
        '.price', '.cost', '.rmb', '.yuan',
        '[class*="price"]', '[class*="cost"]'
    ]);
    product.currentPrice = parsePrice(priceText);

    // 提取原价
    const originalPriceText = extractFirstText([
        selectors.originalPrice,
        '.original-price', '.old-price', '.line-price'
    ]);
    product.originalPrice = parsePrice(originalPriceText);

    // 提取销量
    const salesText = extractFirstText([
        selectors.sales,
        '.sales', '.count', '.sold', '.deal-cnt'
    ]);
    product.sales = parseNumber(salesText);

    // 提取图片
    const imgElement = document.querySelector(selectors.image);
    if (imgElement?.src) {
        product.imageUrl = imgElement.src;
    }

    // 提取店铺
    const shopElement = document.querySelector(selectors.shop);
    if (shopElement?.textContent?.trim()) {
        product.shopName = shopElement.textContent.trim();
    }

    return product;
}

// 提取多个商品（列表页）
function extractMultipleProducts(platform) {
    const selectors = SELECTORS[platform]?.listPage || SELECTORS.taobao.listPage;
    const products = [];

    // 查找商品容器
    const containers = document.querySelectorAll(selectors.container);

    // 如果没找到容器，尝试通用选择器
    const allProducts = containers.length > 0 ?
        Array.from(containers).flatMap(container => container.querySelectorAll(selectors.product)) :
        document.querySelectorAll('[class*="item"], [class*="product"], [class*="card"]');

    console.log(`找到 ${allProducts.length} 个商品元素`);

    allProducts.forEach((productElement, index) => {
        if (index >= 50) return; // 限制最多50个商品

        const product = extractProductFromElement(productElement, selectors, platform);
        if (product) {
            products.push(product);
        }
    });

    return products;
}

// 从商品元素中提取信息
function extractProductFromElement(element, selectors, platform) {
    const product = {
        title: '未知商品',
        currentPrice: 0,
        originalPrice: 0,
        sales: 0,
        imageUrl: '',
        shopName: '',
        url: ''
    };

    // 提取标题
    const titleElement = element.querySelector(selectors.title) ||
                        element.querySelector('a[title], h3, h4, .title, .name');
    if (titleElement) {
        product.title = titleElement.textContent?.trim() || titleElement.getAttribute('title') || '未知商品';
    }

    // 提取链接
    const linkElement = element.querySelector('a[href*="item"], a[href*="detail"]');
    if (linkElement?.href) {
        product.url = linkElement.href;
    }

    // 提取价格
    const priceElement = element.querySelector(selectors.price) ||
                        element.querySelector('[class*="price"], .cost, .rmb, .yuan');
    if (priceElement) {
        product.currentPrice = parsePrice(priceElement.textContent);
    }

    // 提取原价
    const originalPriceElement = element.querySelector(selectors.originalPrice) ||
                               element.querySelector('.original, .old, .line');
    if (originalPriceElement) {
        product.originalPrice = parsePrice(originalPriceElement.textContent);
    }

    // 提取销量
    const salesElement = element.querySelector(selectors.sales) ||
                        element.querySelector('[class*="sale"], [class*="count"], [class*="sold"]');
    if (salesElement) {
        product.sales = parseNumber(salesElement.textContent);
    }

    // 提取图片
    const imgElement = element.querySelector(selectors.image) || element.querySelector('img');
    if (imgElement?.src) {
        product.imageUrl = imgElement.src;
    }

    // 提取店铺
    const shopElement = element.querySelector(selectors.shop) ||
                       element.querySelector('[class*="shop"], [class*="store"], [class*="seller"]');
    if (shopElement) {
        product.shopName = shopElement.textContent?.trim() || '';
    }

    // 过滤无效数据
    if (product.title === '未知商品' && product.currentPrice === 0 && !product.url) {
        return null;
    }

    return product;
}

// 提取第一个匹配元素的文本
function extractFirstText(selectors) {
    for (const selector of selectors) {
        const element = document.querySelector(selector);
        if (element?.textContent?.trim()) {
            return element.textContent.trim();
        }
    }
    return '';
}

// 解析价格
function parsePrice(text) {
    if (!text) return 0;
    const numbers = text.replace(/[^\d.]/g, '');
    const price = parseFloat(numbers);
    return isNaN(price) ? 0 : price;
}

// 解析数字
function parseNumber(text) {
    if (!text) return 0;
    const numbers = text.replace(/[^\d]/g, '');
    const number = parseInt(numbers);
    return isNaN(number) ? 0 : number;
}

// 下载JSON文件
function downloadJSON(data) {
    const jsonData = {
        version: "2.0",
        metadata: {
            scrapeTime: new Date().toISOString(),
            platform: data.platform,
            url: data.url,
            pageTitle: data.title,
            pageType: data.pageType,
            userAgent: navigator.userAgent,
            totalProducts: data.products?.length || 0
        },
        products: data.products?.map((product, index) => ({
            id: index + 1,
            title: product.title || '未知商品',
            price: {
                current: product.currentPrice || 0,
                original: product.originalPrice || 0,
                currency: "CNY",
                symbol: "¥"
            },
            sales: product.sales || 0,
            shop: product.shopName || '',
            image: product.imageUrl || '',
            url: product.url || data.url,
            extractedAt: new Date().toISOString()
        })) || []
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

    console.log(`已提取 ${data.products?.length || 0} 个商品数据`);
    alert(`数据提取完成！共提取 ${data.products?.length || 0} 个商品`);
}

// 创建浮动按钮
function createFloatingButton() {
    if (document.getElementById('enhanced-scraper-btn')) return;

    const button = document.createElement('div');
    button.id = 'enhanced-scraper-btn';
    button.innerHTML = '🛒 增强提取';
    button.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
        color: white;
        padding: 12px 18px;
        border-radius: 8px;
        cursor: pointer;
        z-index: 10000;
        font-size: 14px;
        font-weight: bold;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        transition: all 0.3s ease;
    `;

    button.addEventListener('click', () => {
        try {
            const data = extractPageData();
            if (data && data.products.length > 0) {
                downloadJSON(data);
            } else {
                alert('未找到商品数据，请刷新页面后重试');
            }
        } catch (error) {
            console.error('提取失败:', error);
            alert('提取失败: ' + error.message);
        }
    });

    document.body.appendChild(button);
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(createFloatingButton, 2000);
    });
} else {
    setTimeout(createFloatingButton, 2000);
}

// 导出调试功能
window.enhancedScraper = {
    extractData: extractPageData,
    detectPlatform,
    detectPageType,
    debug: () => {
        console.log('=== 页面调试信息 ===');
        console.log('平台:', detectPlatform());
        console.log('页面类型:', detectPageType());
        console.log('URL:', window.location.href);

        const data = extractPageData();
        console.log('提取到的商品数量:', data.products.length);
        console.log('商品数据:', data.products.slice(0, 3)); // 显示前3个

        return data;
    }
};

console.log('增强版提取器已加载，页面类型:', detectPageType());