console.log('Popup script loaded');

// DOM元素
const statusEl = document.getElementById('status');
const extractBtn = document.getElementById('extractBtn');
let currentTab = null;

// 更新状态
function updateStatus(message) {
    statusEl.textContent = message;
    console.log('Status:', message);
}

// 检测当前页面
async function checkPage() {
    try {
        updateStatus('正在检测页面...');

        // 获取当前标签页
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tabs || tabs.length === 0) {
            updateStatus('❌ 无法获取页面');
            return false;
        }

        currentTab = tabs[0];
        const url = currentTab.url;

        console.log('Current URL:', url);

        // 检查是否为支持的平台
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

// 提取数据
async function extractData() {
    if (!currentTab) {
        updateStatus('❌ 无页面信息');
        return;
    }

    try {
        updateStatus('🔄 正在提取数据...');
        extractBtn.disabled = true;

        // 执行完整的数据提取脚本
        const results = await chrome.scripting.executeScript({
            target: { tabId: currentTab.id },
            function: () => {
                // === 在页面中执行的完整提取逻辑 ===

                // 提取单个商品信息（详情页）
                function extractSingleProduct() {
                    const product = {
                        id: 1,
                        title: '未知商品',
                        price: 0,
                        originalPrice: 0,
                        sales: 0,
                        imageUrl: '',
                        shopName: '',
                        url: window.location.href
                    };

                    // 标题提取
                    const titleSelectors = [
                        'h1[data-title]',
                        '.tb-main-title',
                        '.item-title h1',
                        '.product-title h1',
                        'h1',
                        '.main-title',
                        '[data-spm="title"]'
                    ];

                    for (const selector of titleSelectors) {
                        const element = document.querySelector(selector);
                        if (element && element.textContent && element.textContent.trim()) {
                            product.title = element.textContent.trim();
                            console.log('找到标题:', product.title);
                            break;
                        }
                    }

                    // 价格提取
                    const priceSelectors = [
                        '.tb-rmb-num',
                        '.notranslate',
                        '.price-current',
                        '.current-price',
                        '.tm-price-cur .tm-price-num',
                        '.tm-price .tm-price-num',
                        '[class*="price"][class*="num"]',
                        '[class*="rmb"]'
                    ];

                    for (const selector of priceSelectors) {
                        const elements = document.querySelectorAll(selector);
                        for (const element of elements) {
                            const text = element.textContent || '';
                            const price = parseFloat(text.replace(/[^\d.]/g, ''));
                            if (!isNaN(price) && price > 0 && price < 100000) {
                                product.price = price;
                                console.log('找到价格:', product.price);
                                break;
                            }
                        }
                        if (product.price > 0) break;
                    }

                    // 销量提取
                    const salesSelectors = [
                        '.tm-count',
                        '.deal-cnt',
                        '[data-spm="sellCount"]',
                        '.sales-count'
                    ];

                    for (const selector of salesSelectors) {
                        const element = document.querySelector(selector);
                        if (element && element.textContent) {
                            const sales = parseInt(element.textContent.replace(/[^\d]/g, ''));
                            if (!isNaN(sales) && sales > 0) {
                                product.sales = sales;
                                break;
                            }
                        }
                    }

                    // 图片提取
                    const imgSelectors = [
                        '#J_ImgBooth',
                        '.tb-booth img',
                        '.main-img img',
                        '.product-img img'
                    ];

                    for (const selector of imgSelectors) {
                        const element = document.querySelector(selector);
                        if (element && element.src) {
                            product.imageUrl = element.src;
                            break;
                        }
                    }

                    return product;
                }

                // 从链接中提取商品信息
                function extractProductFromLink(link, index) {
                    const product = {
                        id: index,
                        title: '未知商品',
                        price: 0,
                        url: link.href
                    };

                    // 获取标题
                    let title = link.textContent?.trim();
                    if (!title || title.length < 2 || title.length > 200) {
                        // 查找附近的标题元素
                        const container = link.closest('div, li, td, article, section');
                        if (container) {
                            const titleEl = container.querySelector('h3, h4, .title, [class*="title"], a[title]');
                            if (titleEl) {
                                title = titleEl.textContent?.trim() || titleEl.getAttribute('title') || title;
                            }
                        }
                    }

                    if (title) {
                        product.title = title;
                    }

                    // 查找价格信息
                    const container = link.closest('div, li, td, article, section');
                    if (container) {
                        const priceElements = container.querySelectorAll('*');
                        for (const el of priceElements) {
                            const text = el.textContent?.trim();
                            if (text && /[¥￥]/.test(text)) {
                                const price = parseFloat(text.replace(/[^\d.]/g, ''));
                                if (!isNaN(price) && price > 0 && price < 100000) {
                                    product.price = price;
                                    break;
                                }
                            }
                        }
                    }

                    return product;
                }

                // 备用提取方法
                function fallbackExtraction() {
                    const products = [];

                    // 查找页面中所有包含价格信息的元素
                    const priceElements = Array.from(document.querySelectorAll('*')).filter(el => {
                        const text = el.textContent?.trim();
                        return text && /[¥￥]/.test(text) && text.includes('.');
                    });

                    priceElements.forEach((el, index) => {
                        if (index >= 5) return; // 限制备用提取数量

                        const text = el.textContent?.trim();
                        const price = parseFloat(text.replace(/[^\d.]/g, ''));

                        if (!isNaN(price) && price > 0 && price < 100000) {
                            products.push({
                                id: products.length + 1,
                                title: text.slice(0, 50),
                                price: price,
                                url: window.location.href
                            });
                        }
                    });

                    return products;
                }

                // 主提取函数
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
                    } else if (url.includes('s.taobao.com') || url.includes('list.tmall.com')) {
                        pageType = '商品列表页';
                    } else if (url.includes('ai.m.taobao.com') || url.includes('home')) {
                        pageType = '首页/个人中心';
                    } else if (hostname === 'www.taobao.com' || hostname === 'www.tmall.com') {
                        pageType = '主页';
                    }

                    console.log('页面类型:', pageType);

                    // 基础数据
                    const data = {
                        platform: platform,
                        url: url,
                        title: document.title,
                        pageType: pageType,
                        timestamp: new Date().toISOString(),
                        products: []
                    };

                    // 如果不是商品相关页面，返回提示
                    if (!['商品详情页', '搜索结果页', '商品列表页', '主页'].includes(pageType)) {
                        console.log('当前页面不包含商品信息:', pageType);
                        return {
                            success: false,
                            error: `当前页面类型(${pageType})不包含商品信息，请访问商品详情页、搜索结果页或商品列表页`
                        };
                    }

                    // 针对不同页面类型使用不同的提取策略
                    if (pageType === '商品详情页') {
                        // 详情页：提取当前商品
                        const currentProduct = extractSingleProduct();
                        if (currentProduct) {
                            data.products.push(currentProduct);
                        }
                    } else {
                        // 列表页：查找所有商品链接
                        const productLinks = Array.from(document.querySelectorAll('a[href]')).filter(link => {
                            const href = link.href;
                            // 更严格的商品链接过滤
                            return href.includes('item.taobao.com') ||
                                   href.includes('detail.tmall.com') ||
                                   href.includes('/item.htm') ||
                                   href.includes('/item') ||
                                   href.includes('click.simba.taobao.com');
                        });

                        console.log('找到商品链接:', productLinks.length);

                        // 提取商品信息
                        productLinks.forEach((link, index) => {
                            if (index >= 30) return; // 限制数量

                            const product = extractProductFromLink(link, index + 1);
                            if (product && (product.title !== '未知商品' || product.price > 0)) {
                                data.products.push(product);
                            }
                        });
                    }

                    // 如果没有找到商品，尝试通用提取
                    if (data.products.length === 0) {
                        console.log('使用通用提取方法...');
                        const fallbackProducts = fallbackExtraction();
                        data.products.push(...fallbackProducts);
                    }

                    console.log('提取完成，商品数量:', data.products.length);

                    if (data.products.length === 0) {
                        return {
                            success: false,
                            error: '未能提取到商品信息，请确认页面包含商品内容'
                        };
                    }

                    // 创建下载
                    const jsonData = {
                        version: "1.0",
                        metadata: {
                            platform: data.platform,
                            url: data.url,
                            pageType: data.pageType,
                            timestamp: data.timestamp,
                            totalProducts: data.products.length
                        },
                        products: data.products
                    };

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
                        count: data.products.length,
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
                updateStatus(`✅ 成功提取${result.count}个商品！`);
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

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing...');

    // 绑定事件
    extractBtn.addEventListener('click', extractData);

    // 检测页面
    checkPage();
});