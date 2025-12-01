console.log('Fixed popup script loaded');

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
        extractBtn.textContent = `提取${platform}数据`;
        return true;
    } catch (error) {
        console.error('Page check error:', error);
        updateStatus('❌ 检测失败');
        return false;
    }
}

async function extractData() {
    if (!currentTab) {
        updateStatus('❌ 无页面信息');
        return;
    }

    try {
        updateStatus('🔄 正在提取数据...');
        extractBtn.disabled = true;

        const results = await chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            function: () => {
                try {
                    console.log('开始提取页面数据...');

                    const url = window.location.href;
                    const hostname = window.location.hostname;
                    const platform = hostname.includes('taobao.com') ? '淘宝' : '天猫';

                    // 检测页面类型
                    let pageType = '未知页面';
                    if (url.includes('item.taobao.com') || url.includes('detail.tmall.com')) {
                        pageType = '商品详情页';
                    } else if (url.includes('search') || url.includes('q=')) {
                        pageType = '搜索结果页';
                    } else if (url.includes('s.taobao.com') || url.includes('list.tmall.com') || url.includes('ai.taobao.com')) {
                        pageType = '商品列表页';
                    } else if (url.includes('ai.m.taobao.com') || url.includes('home')) {
                        pageType = '首页/个人中心';
                    } else if (hostname === 'www.taobao.com' || hostname === 'www.tmall.com') {
                        pageType = '主页';
                    }

                    console.log('页面类型:', pageType);

                    const products = [];

                    if (pageType === '商品详情页') {
                        // 详情页提取逻辑
                        const titleSelectors = ['h1[data-title]', '.tb-main-title', '.item-title h1', 'h1'];
                        let title = '未知商品';
                        for (const selector of titleSelectors) {
                            const element = document.querySelector(selector);
                            if (element && element.textContent?.trim()) {
                                title = element.textContent.trim();
                                break;
                            }
                        }

                        const priceSelectors = ['.tb-rmb-num', '.notranslate', '.price-current'];
                        let price = 0;
                        for (const selector of priceSelectors) {
                            const element = document.querySelector(selector);
                            if (element?.textContent) {
                                const priceText = element.textContent.replace(/[^\d.]/g, '');
                                price = parseFloat(priceText);
                                if (!isNaN(price) && price > 0) break;
                            }
                        }

                        products.push({
                            id: 1,
                            title: title,
                            price: price,
                            url: url
                        });
                    } else {
                        // 列表页提取逻辑 - 使用调试版本验证的方法
                        console.log('使用图片链接方法提取商品...');

                        // 方法1: 查找包含图片和链接的容器
                        const imageLinks = document.querySelectorAll('img[src*="alicdn"], img[src*="item"], img[src*="goods"]');
                        console.log('商品图片数量:', imageLinks.length);

                        imageLinks.forEach((img, index) => {
                            if (index >= 30) return; // 限制数量

                            const container = img.closest('div, a, section, article, li, td');
                            if (container) {
                                const link = container.querySelector('a[href]') || (container.tagName === 'A' ? container : null);
                                let title = null;

                                // 多种方式获取标题
                                if (link) {
                                    title = link.textContent?.trim() ||
                                            link.getAttribute('title') ||
                                            link.querySelector('h1, h2, h3, h4, .title, [class*="title"]')?.textContent?.trim();
                                }

                                // 如果没找到标题，尝试从容器中查找
                                if (!title) {
                                    title = container.querySelector('h1, h2, h3, h4, .title, [class*="title"]')?.textContent?.trim() ||
                                           container.textContent?.trim();
                                }

                                if (link && link.href && title && title.length > 10 && title.length < 300) {
                                    const product = {
                                        id: products.length + 1,
                                        title: title,
                                        imageUrl: img.src,
                                        url: link.href,
                                        price: 0,
                                        sales: 0
                                    };

                                    // 从标题中提取价格
                                    const priceMatch = title.match(/到手价\s*[¥￥]\s*(\d+\.?\d*)/);
                                    if (priceMatch) {
                                        product.price = parseFloat(priceMatch[1]);
                                        console.log(`从标题提取价格: ¥${product.price}`);
                                    } else {
                                        // 尝试其他价格格式
                                        const otherPriceMatch = title.match(/[¥￥]\s*(\d+\.?\d*)/);
                                        if (otherPriceMatch) {
                                            product.price = parseFloat(otherPriceMatch[1]);
                                        }
                                    }

                                    // 从标题中提取销量
                                    const salesMatch = title.match(/已售\s*(\d+)/);
                                    if (salesMatch) {
                                        product.sales = parseInt(salesMatch[1]);
                                    }

                                    products.push(product);
                                }
                            }
                        });

                        // 方法2: 查找包含价格的容器作为补充
                        if (products.length < 10) {
                            const priceElements = Array.from(document.querySelectorAll('*')).filter(el => {
                                const text = el.textContent?.trim();
                                return text && /[¥￥]/.test(text) && text.includes('.');
                            });

                            priceElements.slice(0, 20).forEach((priceEl) => {
                                if (products.length >= 30) return;

                                const container = priceEl.closest('div, section, article, li, td');
                                if (container) {
                                    const link = container.querySelector('a[href]');
                                    const title = container.querySelector('h1, h2, h3, h4, .title, [class*="title"]')?.textContent?.trim() ||
                                                 link?.textContent?.trim() ||
                                                 container.textContent?.trim();

                                    const priceText = priceEl.textContent?.trim();
                                    const price = parseFloat(priceText?.replace(/[^\d.]/g, '') || '0');

                                    if (title && price > 0 && title.length > 10 && title.length < 300) {
                                        // 检查是否已存在
                                        const exists = products.some(p => p.title.includes(title.slice(0, 20)));
                                        if (!exists) {
                                            products.push({
                                                id: products.length + 1,
                                                title: title,
                                                price: price,
                                                priceText: priceText,
                                                url: link?.href || window.location.href
                                            });
                                        }
                                    }
                                }
                            });
                        }
                    }

                    console.log('最终提取的商品数量:', products.length);

                    if (products.length === 0) {
                        return {
                            success: false,
                            error: '未能提取到商品信息，请确认页面包含商品内容'
                        };
                    }

                    // 创建JSON数据
                    const jsonData = {
                        version: "2.0",
                        metadata: {
                            scrapeTime: new Date().toISOString(),
                            platform: platform,
                            url: url,
                            pageType: pageType,
                            totalProducts: products.length
                        },
                        products: products.map((product, index) => ({
                            id: index + 1,
                            title: product.title || '未知商品',
                            price: {
                                current: product.price || 0,
                                currency: "CNY",
                                symbol: "¥"
                            },
                            sales: product.sales || 0,
                            image: product.imageUrl || '',
                            url: product.url,
                            extractedAt: new Date().toISOString()
                        }))
                    };

                    // 下载JSON
                    const jsonString = JSON.stringify(jsonData, null, 2);
                    const blob = new Blob([jsonString], { type: 'application/json' });
                    const downloadUrl = URL.createObjectURL(blob);

                    const a = document.createElement('a');
                    a.href = downloadUrl;
                    a.download = `products_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
                    a.style.display = 'none';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(downloadUrl);

                    return {
                        success: true,
                        count: products.length,
                        data: jsonData
                    };
                } catch (error) {
                    console.error('Extraction error:', error);
                    return {
                        success: false,
                        error: error.message
                    };
                }
            }
        });

        if (results && results[0] && results[0].result) {
            const result = results[0].result;
            if (result.success) {
                updateStatus(`✅ 成功提取 ${result.count} 个商品！`);
            } else {
                updateStatus('❌ ' + (result.error || '提取失败'));
            }
        } else {
            updateStatus('❌ 执行失败');
        }
    } catch (error) {
        console.error('Extract error:', error);
        updateStatus('❌ 提取失败: ' + error.message);
    } finally {
        extractBtn.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('Fixed popup DOM loaded');
    extractBtn.addEventListener('click', extractData);
    checkPage();
});