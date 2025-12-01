// 站点检测和选择器配置
const SITE_CONFIG = {
    'taobao.com': {
        name: '淘宝',
        productPage: /item\.taobao\.com\/item\.htm/,
        selectors: {
            // 基本信息
            id: () => {
                const urlParams = new URLSearchParams(window.location.search);
                return urlParams.get('id');
            },
            title: [
                '.tb-main-title',
                '[data-spm="title"]',
                'h1[data-title]'
            ],
            price: [
                '.tb-rmb-num',
                '.notranslate',
                '.price .tb-price-num'
            ],
            originalPrice: [
                '.price-original .tb-price-num',
                '.price .line-price'
            ],

            // 销售信息
            monthlySales: [
                '.tm-count',
                '.tm-ind-sellCount .count',
                '[data-spm="sellCount"]'
            ],
            rating: [
                '.tm-rate-score',
                '.rate-score'
            ],
            reviewCount: [
                '.tm-rate-counter',
                '.rate-counter'
            ],

            // 图片
            mainImage: [
                '#J_ImgBooth',
                '.tb-booth img'
            ],
            gallery: [
                '#J_UlThumb img',
                '.tb-thumb img'
            ],

            // 规格参数
            specifications: [
                '#J_AttrUL',
                '.attributes-list'
            ],

            // 店铺信息
            shopName: [
                '.tb-shop-name a',
                '.shop-name a'
            ],
            sellerId: () => {
                const shopLink = document.querySelector('.tb-shop-name a, .shop-name a');
                return shopLink ? shopLink.href.split('/').pop() : null;
            },

            // 描述
            description: [
                '#description',
                '.tb-detail-desc'
            ]
        },

        // 自定义提取函数
        extractors: {
            title: (element) => {
                return element ? element.textContent.trim() : null;
            },

            price: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d.]/g, '');
                return parseFloat(text) || null;
            },

            sales: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d]/g, '');
                return parseInt(text) || null;
            },

            rating: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d.]/g, '');
                return parseFloat(text) || null;
            },

            images: (elements) => {
                if (!elements || elements.length === 0) return [];
                return Array.from(elements).map(img => ({
                    url: img.src || img.getAttribute('data-src'),
                    alt: img.alt || ''
                })).filter(item => item.url);
            }
        }
    },

    'tmall.com': {
        name: '天猫',
        productPage: /detail\.tmall\.com\/item\.htm/,
        selectors: {
            id: () => {
                const urlParams = new URLSearchParams(window.location.search);
                return urlParams.get('id');
            },
            title: [
                '.tb-detail-hd h1',
                '.item-title h1'
            ],
            price: [
                '.tm-price .tm-price-cur',
                '.tm-price .tm-price-cur .tm-price-num'
            ],
            originalPrice: [
                '.tm-price .tm-price-original',
                '.tm-price .tm-price-ori'
            ],

            monthlySales: [
                '.tm-count',
                '.tm-ind-sellCount .count'
            ],
            rating: [
                '.tm-rate-score',
                '.rate-score'
            ],
            reviewCount: [
                '.tm-rate-counter',
                '.rate-counter'
            ],

            mainImage: [
                '#J_ImgBooth',
                '.tm-img-booth img'
            ],
            gallery: [
                '#J_UlThumb img',
                '.tm-img-thumb img'
            ],

            specifications: [
                '#J_AttrUL',
                '.attributes-list'
            ],

            shopName: [
                '.shop-name a',
                '.slogo a'
            ],

            description: [
                '#description',
                '.tm-detail-desc'
            ]
        },

        extractors: {
            title: (element) => element ? element.textContent.trim() : null,
            price: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d.]/g, '');
                return parseFloat(text) || null;
            },
            sales: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d]/g, '');
                return parseInt(text) || null;
            },
            rating: (element) => {
                if (!element) return null;
                const text = element.textContent.replace(/[^\d.]/g, '');
                return parseFloat(text) || null;
            }
        }
    }
};

class SiteDetector {
    constructor() {
        this.currentSite = null;
        this.currentConfig = null;
    }

    // 检测当前网站
    detectCurrentSite() {
        const hostname = window.location.hostname;
        const url = window.location.href;

        for (const [domain, config] of Object.entries(SITE_CONFIG)) {
            if (hostname.includes(domain)) {
                // 检查是否为商品页面
                if (config.productPage.test(url)) {
                    this.currentSite = domain;
                    this.currentConfig = config;
                    return {
                        site: domain,
                        name: config.name,
                        isProductPage: true,
                        config: config
                    };
                }
            }
        }

        return {
            site: null,
            name: '未知网站',
            isProductPage: false,
            config: null
        };
    }

    // 获取当前站点配置
    getCurrentConfig() {
        if (!this.currentConfig) {
            this.detectCurrentSite();
        }
        return this.currentConfig;
    }

    // 提取数据
    extractData(fieldNames = []) {
        if (!this.currentConfig) {
            throw new Error('当前网站不支持');
        }

        const data = {};
        const { selectors, extractors } = this.currentConfig;

        for (const field of fieldNames) {
            const selectorConfig = selectors[field];

            if (!selectorConfig) {
                console.warn(`Selector not found for field: ${field}`);
                continue;
            }

            // 如果是函数，直接调用
            if (typeof selectorConfig === 'function') {
                data[field] = selectorConfig();
                continue;
            }

            // 如果是数组，尝试多个选择器
            if (Array.isArray(selectorConfig)) {
                let element = null;
                for (const selector of selectorConfig) {
                    element = document.querySelector(selector);
                    if (element) break;
                }

                // 使用对应的提取器
                const extractor = extractors[field];
                if (extractor) {
                    data[field] = extractor(element);
                } else {
                    data[field] = element ? element.textContent.trim() : null;
                }
            } else {
                // 单个选择器
                const element = document.querySelector(selectorConfig);
                const extractor = extractors[field];

                if (extractor) {
                    data[field] = extractor(element);
                } else {
                    data[field] = element ? element.textContent.trim() : null;
                }
            }
        }

        return data;
    }

    // 等待元素出现
    async waitForElement(selector, timeout = 5000) {
        const startTime = Date.now();

        while (Date.now() - startTime < timeout) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim()) {
                return element;
            }
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        return null;
    }

    // 等待多个元素
    async waitForElements(selector, timeout = 5000) {
        const startTime = Date.now();

        while (Date.now() - startTime < timeout) {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
                return Array.from(elements);
            }
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        return [];
    }

    // 检查页面是否完全加载
    async waitForPageLoad() {
        // 等待关键元素加载
        const criticalSelectors = [
            '.tb-main-title',
            '.tb-detail-hd h1',
            'h1'
        ];

        for (const selector of criticalSelectors) {
            const element = await this.waitForElement(selector, 3000);
            if (element && element.textContent.trim()) {
                return true;
            }
        }

        return false;
    }

    // 模拟滚动触发懒加载
    async simulateScroll() {
        const scrollHeight = document.documentElement.scrollHeight;
        const viewportHeight = window.innerHeight;
        const scrollStep = viewportHeight * 0.8;

        for (let i = 0; i < scrollHeight; i += scrollStep) {
            window.scrollTo(0, i);
            await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500));
        }

        // 回到顶部
        window.scrollTo(0, 0);
    }

    // 检测反爬虫措施
    detectAntiBot() {
        const antiBotIndicators = [
            '.captcha',
            '#nocaptcha',
            '.antispam',
            '[class*="captcha"]',
            '[id*="nocaptcha"]'
        ];

        for (const selector of antiBotIndicators) {
            if (document.querySelector(selector)) {
                return true;
            }
        }

        return false;
    }

    // 获取页面基本信息
    getPageInfo() {
        return {
            url: window.location.href,
            title: document.title,
            referrer: document.referrer,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent
        };
    }
}

// 导出给content script使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SiteDetector, SITE_CONFIG };
} else if (typeof window !== 'undefined') {
    window.SiteDetector = SiteDetector;
    window.SITE_CONFIG = SITE_CONFIG;
}