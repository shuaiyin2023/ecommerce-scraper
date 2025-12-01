// 立即执行的页面分析脚本
console.log('=== 开始页面分析 ===');

// 基本信息
console.log('页面基本信息:');
console.log('- 标题:', document.title);
console.log('- URL:', window.location.href);
console.log('- 域名:', window.location.hostname);

// 分析价格元素
console.log('\n=== 价格元素分析 ===');
const allElements = document.querySelectorAll('*');
const priceElements = [];

allElements.forEach(el => {
    const text = el.textContent || '';
    // 匹配包含¥符号、数字+小数点、或者"元"字的元素
    if (text.match(/[¥$]\s*\d+/) || text.match(/\d+\.\d+/) || text.match(/[0-9]+元/)) {
        const rect = el.getBoundingClientRect();
        const isVisible = rect.width > 0 && rect.height > 0;

        if (isVisible && text.trim().length < 50) { // 只显示可见且不太长的文本
            priceElements.push({
                text: text.trim(),
                tagName: el.tagName.toLowerCase(),
                className: el.className,
                id: el.id,
                selector: getElementSelector(el)
            });
        }
    }
});

console.log('找到的价格元素:', priceElements.slice(0, 10)); // 只显示前10个

// 分析标题元素
console.log('\n=== 标题元素分析 ===');
const titleSelectors = [
    'h1', 'h2', '.title', '.product-title', '.item-title',
    '.tb-main-title', '[data-spm="title"]',
    '.tb-detail-hd h1', '.item-title h1', '.main-title'
];

const foundTitles = [];
titleSelectors.forEach(selector => {
    const element = document.querySelector(selector);
    if (element && element.textContent.trim()) {
        foundTitles.push({
            selector: selector,
            text: element.textContent.trim(),
            tagName: element.tagName.toLowerCase(),
            className: element.className,
            id: element.id
        });
    }
});

console.log('找到的标题元素:', foundTitles);

// 生成元素选择器的函数
function getElementSelector(element) {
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

console.log('\n=== 分析完成 ===');