// 页面结构分析器
console.log('=== 页面结构分析器加载 ===');

function analyzeCurrentPage() {
    console.log('=== 页面基本信息 ===');
    console.log('URL:', window.location.href);
    console.log('标题:', document.title);
    console.log('域名:', window.location.hostname);
    console.log('路径:', window.location.pathname);

    // 查找所有可能包含商品信息的元素
    console.log('\n=== 商品相关元素分析 ===');

    // 查找可能的商品容器
    const possibleContainers = [
        '.ItemsList', '.item-list', '.product-list', '.grid-items',
        '.card-wrap', '.items-container', '.goods-list', '.list-items'
    ];

    console.log('商品容器分析:');
    possibleContainers.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
            console.log(`✓ ${selector}: 找到 ${elements.length} 个`);
        } else {
            console.log(`✗ ${selector}: 未找到`);
        }
    });

    // 查找可能的商品元素
    const possibleItems = [
        '.item', '.product', '.card', '.product-item',
        '[class*="item"]', '[class*="product"]', '[class*="card"]',
        'article', '.goods', '.grid-item'
    ];

    console.log('\n商品元素分析:');
    possibleItems.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
            console.log(`✓ ${selector}: 找到 ${elements.length} 个`);
            // 显示前几个元素的示例
            Array.from(elements).slice(0, 2).forEach((el, i) => {
                console.log(`  示例 ${i + 1}:`, {
                    tag: el.tagName.toLowerCase(),
                    class: el.className,
                    text: el.textContent?.slice(0, 50) + '...',
                    hasLink: !!el.querySelector('a[href]'),
                    hasPrice: !!el.querySelector('[class*="price"], .price, .cost')
                });
            });
        }
    });

    // 查找价格相关元素
    console.log('\n=== 价格元素分析 ===');
    const priceSelectors = [
        '.price', '[class*="price"]', '.cost', '.rmb', '.yuan',
        '.current-price', '.sale-price', '.product-price'
    ];

    const priceElements = [];
    priceSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
            const text = el.textContent?.trim();
            if (text && /[\d¥￥]/.test(text)) {
                priceElements.push({
                    element: el,
                    text: text,
                    selector: selector,
                    className: el.className
                });
            }
        });
    });

    console.log('找到的价格元素:', priceElements.slice(0, 10));

    // 查找标题相关元素
    console.log('\n=== 标题元素分析 ===');
    const titleSelectors = [
        'h1', 'h2', 'h3', 'h4',
        '.title', '[class*="title"]', '.name', '[class*="name"]'
    ];

    titleSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0 && elements.length < 20) { // 避免显示太多
            console.log(`\n${selector} (${elements.length}个):`);
            Array.from(elements).slice(0, 5).forEach((el, i) => {
                const text = el.textContent?.trim();
                if (text && text.length > 5 && text.length < 100) {
                    console.log(`  ${i + 1}. "${text.slice(0, 50)}${text.length > 50 ? '...' : ''}"`);
                }
            });
        }
    });

    // 查找图片元素
    console.log('\n=== 图片元素分析 ===');
    const imgElements = document.querySelectorAll('img[src]');
    const productImgs = Array.from(imgElements).filter(img => {
        const src = img.src.toLowerCase();
        return src.includes('item') || src.includes('product') || src.includes('goods') ||
               src.includes('taobaocdn') || src.includes('alicdn');
    });

    console.log(`找到 ${productImgs.length} 个可能的商品图片`);
    productImgs.slice(0, 5).forEach((img, i) => {
        console.log(`  ${i + 1}. ${img.src}`);
    });

    // 查找链接元素
    console.log('\n=== 链接元素分析 ===');
    const linkElements = document.querySelectorAll('a[href]');
    const productLinks = Array.from(linkElements).filter(link => {
        const href = link.href;
        return href.includes('item.taobao.com') || href.includes('detail.tmall.com') ||
               href.includes('/item.htm') || href.includes('/item');
    });

    console.log(`找到 ${productLinks.length} 个商品详情链接`);
    productLinks.slice(0, 5).forEach((link, i) => {
        console.log(`  ${i + 1}. ${link.href}`);
        console.log(`     文本: "${link.textContent?.slice(0, 50)}"`);
    });

    // 生成推荐的选择器
    console.log('\n=== 推荐选择器 ===');

    if (productLinks.length > 0) {
        console.log('✓ 商品链接选择器建议: a[href*="item"]');
    }

    if (priceElements.length > 0) {
        const bestPriceSelector = priceElements[0].selector;
        console.log(`✓ 价格选择器建议: ${bestPriceSelector}`);
    }

    if (productImgs.length > 0) {
        console.log('✓ 图片选择器建议: img[src*="alicdn"]');
    }

    return {
        containers: possibleContainers.filter(s => document.querySelectorAll(s).length > 0),
        items: possibleItems.filter(s => document.querySelectorAll(s).length > 0),
        priceElements: priceElements,
        productLinks: productLinks,
        productImgs: productImgs
    };
}

// 立即执行分析
console.log('开始分析页面结构...');
const analysisResult = analyzeCurrentPage();

// 导出到全局
window.pageAnalyzer = {
    analyze: analyzeCurrentPage,
    result: analysisResult
};

console.log('\n=== 分析完成 ===');
console.log('使用 window.pageAnalyzer.result 查看详细结果');