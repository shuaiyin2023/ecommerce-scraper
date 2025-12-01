// Content Script - 在网页中运行，负责数据提取和页面操作

class EcommerceScraper {
    constructor() {
        this.siteDetector = null;
        this.dataFormatter = null;
        this.isInitialized = false;
        this.isScraping = false;
        this.currentSite = null;

        this.init();
    }

    async init() {
        try {
            // 加载工具类
            await this.loadUtils();

            // 检测当前网站
            const siteInfo = this.siteDetector.detectCurrentSite();
            this.currentSite = siteInfo;

            console.log('Scraper initialized for:', siteInfo);

            this.isInitialized = true;

            // 监听来自popup的消息
            chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                this.handleMessage(message, sender, sendResponse);
                return true; // 保持消息通道开放
            });

            // 如果启用了自动抓取
            this.checkAutoScrape();

        } catch (error) {
            console.error('Failed to initialize scraper:', error);
        }
    }

    async loadUtils() {
        // 动态加载工具类
        const utils = ['site-detector.js', 'data-formatter.js'];

        for (const util of utils) {
            await this.loadScript(`../utils/${util}`);
        }

        // 初始化工具类
        this.siteDetector = new SiteDetector();
        this.dataFormatter = new DataFormatter();
    }

    async loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = chrome.runtime.getURL(src);
            script.onload = () => {
                document.head.removeChild(script);
                resolve();
            };
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    // 处理消息
    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'getProductPreview':
                    const preview = await this.getProductPreview();
                    sendResponse({ success: true, data: preview });
                    break;

                case 'startScraping':
                    await this.startScraping(message.settings);
                    sendResponse({ success: true });
                    break;

                case 'checkPageSupport':
                    const support = this.checkPageSupport();
                    sendResponse({ success: true, data: support });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Message handling error:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    // 获取商品预览信息
    async getProductPreview() {
        if (!this.currentSite || !this.currentSite.isProductPage) {
            return null;
        }

        try {
            const fields = ['title', 'price'];
            const data = this.siteDetector.extractData(fields);

            return {
                title: data.title,
                price: data.price ? `¥${data.price}` : '未知价格'
            };
        } catch (error) {
            console.error('Failed to get product preview:', error);
            return null;
        }
    }

    // 检查页面支持
    checkPageSupport() {
        return {
            supported: this.currentSite ? this.currentSite.isProductPage : false,
            site: this.currentSite ? this.currentSite.name : '未知网站',
            url: window.location.href,
            hasAntiBot: this.siteDetector ? this.siteDetector.detectAntiBot() : false
        };
    }

    // 开始抓取数据
    async startScraping(settings = {}) {
        if (this.isScraping) {
            throw new Error('抓取正在进行中');
        }

        if (!this.currentSite || !this.currentSite.isProductPage) {
            throw new Error('当前页面不支持抓取');
        }

        this.isScraping = true;

        try {
            // 发送进度更新
            this.sendProgress('正在初始化...', 10);

            // 等待页面完全加载
            await this.waitForPageReady();
            this.sendProgress('页面加载完成', 20);

            // 检查反爬虫措施
            if (this.siteDetector.detectAntiBot()) {
                throw new Error('检测到反爬虫措施，请手动验证后重试');
            }

            this.sendProgress('开始提取数据...', 30);

            // 提取完整商品数据
            const productData = await this.extractCompleteProductData(settings);
            this.sendProgress('数据提取完成', 70);

            // 格式化数据
            const formattedData = this.dataFormatter.formatProductData(
                productData,
                this.currentSite.site,
                settings
            );
            this.sendProgress('数据格式化完成', 85);

            // 生成文件名
            const filename = this.dataFormatter.generateFilename(
                settings.filenamePattern || 'timestamp',
                formattedData.product,
                this.currentSite.name
            );

            this.sendProgress('正在保存数据...', 95);

            // 保存数据到本地存储
            await this.saveData(formattedData, filename, settings.format || 'json');

            this.sendProgress('抓取完成！', 100);

            // 发送完成消息
            try {
                await chrome.runtime.sendMessage({
                    action: 'scrapingComplete',
                    count: 1,
                    filename: filename,
                    productTitle: formattedData.product.basic?.title
                });
            } catch (error) {
                console.warn('Failed to send completion message:', error);
            }

        } catch (error) {
            console.error('Scraping failed:', error);

            // 发送错误消息
            chrome.runtime.sendMessage({
                action: 'scrapingError',
                error: error.message
            });

            throw error;
        } finally {
            this.isScraping = false;
        }
    }

    // 等待页面准备就绪
    async waitForPageReady() {
        // 等待关键元素加载
        await this.siteDetector.waitForPageLoad();

        // 模拟滚动以触发懒加载
        if (Math.random() < 0.3) { // 30%概率进行滚动
            await this.siteDetector.simulateScroll();
            await this.sleep(1000);
        }
    }

    // 提取完整商品数据
    async extractCompleteProductData(settings) {
        const config = this.siteDetector.getCurrentConfig();
        const allFields = Object.keys(config.selectors);

        // 根据设置过滤字段
        let fieldsToExtract = allFields;
        if (settings.fields && settings.fields.length > 0) {
            const fieldMap = {
                'basic': ['id', 'title', 'price', 'originalPrice'],
                'sales': ['monthlySales', 'rating', 'reviewCount'],
                'images': ['mainImage', 'gallery'],
                'details': ['specifications', 'description']
            };

            fieldsToExtract = [];
            settings.fields.forEach(category => {
                if (fieldMap[category]) {
                    fieldsToExtract.push(...fieldMap[category]);
                }
            });
        }

        // 提取数据
        const data = this.siteDetector.extractData(fieldsToExtract);

        // 添加页面信息
        data.url = window.location.href;
        data.platform = this.currentSite.site;

        // 特殊处理某些字段
        await this.processSpecialFields(data);

        return data;
    }

    // 处理特殊字段
    async processSpecialFields(data) {
        const config = this.siteDetector.getCurrentConfig();

        // 处理图片画廊
        if (!data.gallery && config.selectors.gallery) {
            const galleryElements = await this.siteDetector.waitForElements(
                config.selectors.gallery[0] || config.selectors.gallery,
                3000
            );

            if (galleryElements.length > 0) {
                data.gallery = this.siteDetector.extractors.images(galleryElements);
            }
        }

        // 处理规格参数（通常在特定标签页中）
        if (!data.specifications) {
            try {
                // 尝试点击规格标签
                const specTab = document.querySelector('[data-tab="specifications"], .spec-tab, #J_AttrUL');
                if (specTab && specTab.style.display !== 'none') {
                    specTab.click();
                    await this.sleep(1000);

                    // 重新提取规格
                    data.specifications = this.siteDetector.extractData(['specifications']).specifications;
                }
            } catch (error) {
                console.warn('Failed to extract specifications:', error);
            }
        }

        // 处理评价数量
        if (!data.reviewCount) {
            const reviewSelectors = [
                '.tm-rate-counter a',
                '.rate-counter a',
                '.reviews-count a'
            ];

            for (const selector of reviewSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    const text = element.textContent;
                    const number = parseInt(text.replace(/[^\d]/g, ''));
                    if (!isNaN(number)) {
                        data.reviewCount = number;
                        break;
                    }
                }
            }
        }
    }

    // 保存数据到本地存储
    async saveData(data, filename, format) {
        try {
            // 获取现有数据
            const result = await chrome.storage.local.get(['scrapedData']);
            const existingData = result.scrapedData || [];

            // 添加新数据
            const newDataItem = {
                data: data,
                filename: filename,
                format: format,
                timestamp: new Date().toISOString(),
                productTitle: data.product?.basic?.title || '未知商品',
                platform: data.metadata?.platform || 'unknown'
            };

            existingData.push(newDataItem);

            // 限制存储数量（最多保存50条记录）
            if (existingData.length > 50) {
                existingData.splice(0, existingData.length - 50);
            }

            // 保存到本地存储
            await chrome.storage.local.set({ scrapedData: existingData });

            console.log('Data saved successfully:', filename);
        } catch (error) {
            console.error('Failed to save data:', error);
            throw new Error('数据保存失败: ' + error.message);
        }
    }

    // 发送进度更新
    sendProgress(text, progress) {
        try {
            chrome.runtime.sendMessage({
                action: 'scrapingProgress',
                text: text,
                progress: progress
            });
        } catch (error) {
            console.warn('Failed to send progress message:', error);
        }
    }

    // 检查是否需要自动抓取
    async checkAutoScrape() {
        try {
            const result = await chrome.storage.sync.get(['scraperSettings']);
            const settings = result.scraperSettings;

            if (settings && settings.autoScrape && this.currentSite && this.currentSite.isProductPage) {
                // 延迟2秒后自动开始抓取
                setTimeout(() => {
                    if (!this.isScraping) {
                        console.log('Auto-scraping started');
                        this.startScraping(settings);
                    }
                }, 2000);
            }
        } catch (error) {
            console.warn('Failed to check auto-scrape setting:', error);
        }
    }

    // 工具函数：延迟
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 工具函数：等待元素出现
    async waitForElement(selector, timeout = 5000) {
        return this.siteDetector.waitForElement(selector, timeout);
    }

    // 工具函数：等待多个元素
    async waitForElements(selector, timeout = 5000) {
        return this.siteDetector.waitForElements(selector, timeout);
    }
}

// 初始化抓取器
let scraper;

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        scraper = new EcommerceScraper();
    });
} else {
    scraper = new EcommerceScraper();
}

// 导出给开发者工具使用（调试用）
window.ecommerceScraper = scraper;