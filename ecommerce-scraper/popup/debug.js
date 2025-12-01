// 调试版本 - 用于分析页面结构
console.log('Debug popup script loaded');

const statusEl = document.getElementById('status');
const extractBtn = document.getElementById('extractBtn');
let currentTab = null;

function updateStatus(message) {
    statusEl.textContent = message;
    console.log('Status:', message);
}

async function checkPage() {
    try {
        updateStatus('正在检测页面...');
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tabs || tabs.length === 0) {
            updateStatus('❌ 无法获取页面');
            return false;
        }
        currentTab = tabs[0];
        const url = currentTab.url;
        if (!url || (!url.includes('taobao.com') && !url.includes('tmall.com'))) {
            updateStatus('❌ 仅支持淘宝/天猫页面');
            extractBtn.disabled = true;
            return false;
        }
        const platform = url.includes('taobao.com') ? '淘宝' : '天猫';
        updateStatus(`✅ ${platform}页面已就绪`);
        extractBtn.disabled = false;
        extractBtn.textContent = `分析页面结构`;
        return true;
    } catch (error) {
        console.error('Page check error:', error);
        updateStatus('❌ 检测失败');
        return false;
    }
}

async function analyzePage() {
    if (!currentTab) {
        updateStatus('❌ 无页面信息');
        return;
    }

    try {
        updateStatus('🔍 正在分析页面结构...');
        extractBtn.disabled = true;

        const results = await chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            function: () => {
                console.log('=== 开始页面结构分析 ===');

                // 基础信息
                const basicInfo = {
                    url: window.location.href,
                    title: document.title,
                    hostname: window.location.hostname,
                    pathname: window.location.pathname
                };

                console.log('基础信息:', basicInfo);

                // 查找所有可能的商品容器
                const possibleContainers = [
                    '.item', '.product', '.card', '.goods', '[class*="item"]',
                    '[class*="product"]', '[class*="card"]', '[class*="goods"]',
                    'article', 'section[data-item]'
                ];

                const containers = {};
                possibleContainers.forEach(selector => {
                    const elements = document.querySelectorAll(selector);
                    if (elements.length > 0) {
                        containers[selector] = elements.length;
                        console.log(`${selector}: ${elements.length} 个元素`);
                    }
                });

                // 查找所有链接
                const allLinks = Array.from(document.querySelectorAll('a[href]'));
                console.log('页面总链接数:', allLinks.length);

                // 分析链接类型
                const linkAnalysis = {
                    total: allLinks.length,
                    productLinks: 0,
                    navigationLinks: 0,
                    otherLinks: 0,
                    productExamples: []
                };

                allLinks.forEach(link => {
                    const href = link.href;
                    const text = link.textContent?.trim();

                    if (href.includes('item.taobao.com') || href.includes('detail.tmall.com')) {
                        linkAnalysis.productLinks++;
                        if (linkAnalysis.productExamples.length < 5) {
                            linkAnalysis.productExamples.push({
                                href: href,
                                text: text || '无文本'
                            });
                        }
                    } else if (href.includes('trade.taobao.com') ||
                              href.includes('member') ||
                              href.includes('cart') ||
                              text.includes('已买') ||
                              text.includes('已卖')) {
                        linkAnalysis.navigationLinks++;
                    } else {
                        linkAnalysis.otherLinks++;
                    }
                });

                console.log('链接分析:', linkAnalysis);

                // 查找包含价格的元素
                const priceElements = Array.from(document.querySelectorAll('*')).filter(el => {
                    const text = el.textContent?.trim();
                    return text && /[¥￥]/.test(text);
                });

                console.log('包含价格的元素数:', priceElements.length);
                console.log('价格元素示例:');
                priceElements.slice(0, 10).forEach((el, i) => {
                    console.log(`${i + 1}. "${el.textContent?.trim()}" - 标签: ${el.tagName}, 类: ${el.className}`);
                });

                // 查找可能包含商品信息的区域
                const productAreas = [];
                const sections = document.querySelectorAll('div, section, article');

                sections.forEach(section => {
                    const text = section.textContent?.trim();
                    if (text && text.length > 50 && text.length < 1000) {
                        const hasPrice = /[¥￥]/.test(text);
                        const hasLink = section.querySelector('a[href]');
                        const hasImage = section.querySelector('img');

                        if (hasPrice && (hasLink || hasImage)) {
                            productAreas.push({
                                tag: section.tagName,
                                className: section.className,
                                textLength: text.length,
                                hasPrice: hasPrice,
                                hasLink: !!hasLink,
                                hasImage: !!hasImage,
                                preview: text.slice(0, 100) + '...'
                            });
                        }
                    }
                });

                console.log('可能包含商品信息的区域:', productAreas.length);
                productAreas.slice(0, 5).forEach((area, i) => {
                    console.log(`区域 ${i + 1}:`, area);
                });

                // 尝试新的商品提取方法
                const products = [];

                // 方法1: 查找包含图片和链接的容器
                const imageLinks = document.querySelectorAll('img[src*="alicdn"], img[src*="item"], img[src*="goods"]');
                console.log('商品图片数量:', imageLinks.length);

                imageLinks.forEach((img, index) => {
                    if (index >= 10) return;

                    const container = img.closest('div, a, section, article');
                    if (container) {
                        const link = container.querySelector('a[href]') || (container.tagName === 'A' ? container : null);
                        const title = container.querySelector('h1, h2, h3, h4, .title, [class*="title"]') ||
                                     (link ? link : container).textContent?.trim();

                        if (link && link.href) {
                            products.push({
                                id: index + 1,
                                title: title?.slice(0, 100) || '未知商品',
                                imageUrl: img.src,
                                url: link.href,
                                price: 0
                            });
                        }
                    }
                });

                // 方法2: 查找包含价格的容器
                priceElements.slice(0, 20).forEach((priceEl, index) => {
                    if (products.length >= 10) return;

                    const container = priceEl.closest('div, section, article, li, td');
                    if (container) {
                        const link = container.querySelector('a[href]');
                        const title = container.querySelector('h1, h2, h3, h4, .title, [class*="title"]') ||
                                     container.querySelector('a[href]')?.textContent?.trim();

                        const priceText = priceEl.textContent?.trim();
                        const price = parseFloat(priceText?.replace(/[^\d.]/g, '') || '0');

                        if (title && price > 0) {
                            products.push({
                                id: products.length + 1,
                                title: title?.slice(0, 100) || '未知商品',
                                price: price,
                                priceText: priceText,
                                url: link?.href || window.location.href
                            });
                        }
                    }
                });

                console.log('提取到的商品数量:', products.length);
                products.forEach((product, i) => {
                    console.log(`商品 ${i + 1}:`, product);
                });

                return {
                    success: true,
                    analysis: {
                        basicInfo,
                        containers,
                        linkAnalysis,
                        priceElementCount: priceElements.length,
                        productAreaCount: productAreas.length,
                        extractedProducts: products.length
                    },
                    products: products
                };
            }
        });

        if (results && results[0] && results[0].result) {
            const result = results[0].result;
            if (result.success) {
                updateStatus(`✅ 分析完成！找到 ${result.products.length} 个商品`);
                console.log('页面分析结果:', result.analysis);
                console.log('提取的商品:', result.products);
            }
        } else {
            updateStatus('❌ 分析失败');
        }
    } catch (error) {
        console.error('Analysis error:', error);
        updateStatus('❌ 分析失败: ' + error.message);
    } finally {
        extractBtn.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('Debug popup DOM loaded');
    extractBtn.addEventListener('click', analyzePage);
    checkPage();
});