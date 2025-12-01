// 调试版本Content Script - 用于分析页面结构

console.log('调试版商品信息提取器 loaded');

// 检查当前页面
function checkPage() {
    console.log('=== 基本页面信息 ===');
    console.log('页面标题:', document.title);
    console.log('页面URL:', window.location.href);
    console.log('域名:', window.location.hostname);
    console.log('路径:', window.location.pathname);
}

// 分析价格元素
function analyzePriceElements() {
    console.log('\n=== 价格元素分析 ===');
    const allElements = document.querySelectorAll('*');
    const priceElements = [];

    allElements.forEach(el => {
        const text = el.textContent || '';
        // 匹配包含¥符号、数字+小数点、或者"元"字的元素
        if (text.match(/[¥$]\s*\d+/) || text.match(/\d+\.\d+/) || text.match(/[0-9]+元/)) {
            const rect = el.getBoundingClientRect();
            const isVisible = rect.width > 0 && rect.height > 0;

            priceElements.push({
                text: text.trim(),
                selector: getSelector(el),
                className: el.className,
                id: el.id,
                visible: isVisible,
                rect: {
                    width: rect.width,
                    height: rect.height,
                    top: rect.top,
                    left: rect.left
                }
            });
        }
    });

    // 过滤出可见的价格元素
    const visiblePriceElements = priceElements.filter(el => el.visible);
    console.log('找到的所有价格元素数量:', priceElements.length);
    console.log('可见的价格元素数量:', visiblePriceElements.length);

    console.log('\n价格元素详情:');
    visiblePriceElements.forEach((el, index) => {
        console.log(`${index + 1}. 文本: "${el.text}"`);
        console.log(`   选择器: ${el.selector}`);
        console.log(`   类名: ${el.className}`);
        console.log(`   ID: ${el.id || '无'}`);
        console.log(`   位置: (${Math.round(el.rect.left)}, ${Math.round(el.rect.top)})`);
        console.log(`   尺寸: ${Math.round(el.rect.width)}x${Math.round(el.rect.height)}`);
        console.log('');
    });

    return visiblePriceElements;
}

// 分析销量元素
function analyzeSalesElements() {
    console.log('\n=== 销量元素分析 ===');
    const allElements = document.querySelectorAll('*');
    const salesElements = [];
    const salesKeywords = ['月销', '销量', '已售', '付款', '笔', '收货', '人气'];

    allElements.forEach(el => {
        const text = el.textContent || '';
        if (salesKeywords.some(keyword => text.includes(keyword))) {
            const rect = el.getBoundingClientRect();

            salesElements.push({
                text: text.trim(),
                selector: getSelector(el),
                className: el.className,
                id: el.id,
                rect: {
                    width: rect.width,
                    heading: rect.height,
                    top: rect.top,
                    left: rect.left
                }
            });
        }
    });

    console.log('找到的销量元素数量:', salesElements.length);

    console.log('\n销量元素详情:');
    salesElements.forEach((el, index) => {
        console.log(`${index + 1}. 文本: "${el.text}"`);
        console.log(`   选择器: ${el.selector}`);
        console.log(`   类名: ${el.className}`);
        console.log(`   ID: ${el.id || '无'}`);
        console.log('');
    });

    return salesElements;
}

// 分析商品标题元素
function analyzeTitleElements() {
    console.log('\n=== 标题元素分析 ===');
    const titleSelectors = [
        'h1', 'h2', '.title', '.product-title', '.item-title',
        '.tb-main-title', '[data-spm="title"]',
        '.tb-detail-hd h1', '.item-title h1', '.main-title'
    ];

    console.log('测试常见标题选择器:');
    titleSelectors.forEach(selector => {
        const element = document.querySelector(selector);
        console.log(`- ${selector}:`, element ? {
            found: true,
            text: element.textContent.trim(),
            className: element.className,
            id: element.id
        } : { found: false });
    });
}

// 测试特定选择器
function testSelector(selector) {
    console.log(`\n=== 测试选择器: ${selector} ===`);
    const element = document.querySelector(selector);

    if (element) {
        console.log('找到元素:', {
            tag: element.tagName.toLowerCase(),
            text: element.textContent.trim(),
            className: element.className,
            id: element.id,
            innerHTML: element.innerHTML.length > 200 ? element.innerHTML.substring(0, 200) + '...' : element.innerHTML
        });
        return element;
    } else {
        console.log('未找到元素');
        return null;
    }
}

// 获取元素选择器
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

// 等待页面完全加载
function waitForPageLoad() {
    return new Promise(resolve => {
        if (document.readyState === 'complete') {
            resolve();
        } else {
            window.addEventListener('load', resolve);
        }
    });
}

// 初始化调试功能
async function initDebugger() {
    console.log('调试器初始化...');

    // 等待页面加载
    await waitForPageLoad();

    // 执行分析
    checkPage();
    analyzeTitleElements();
    const priceElements = analyzePriceElements();
    const salesElements = analyzeSalesElements();

    // 提供调试工具
    window.debugPage = {
        checkPage,
        analyzePriceElements,
        analyzeSalesElements,
        analyzeTitleElements,
        testSelector,
        waitForPageLoad
    };

    console.log('\n调试工具已加载完成！');
    console.log('使用方法:');
    console.log('- debugPage.checkPage() - 检查页面基本信息');
    console.log('- debugPage.analyzePriceElements() - 分析价格元素');
    console.log('- debugPage.analyzeSalesElements() - 分析销量元素');
    console.log('- debugPage.testSelector(".your-selector") - 测试选择器');

    return { priceElements, salesElements };
}

// 立即初始化
initDebugger();