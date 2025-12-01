// Background Script - 服务工作者，负责数据管理和后台任务

class BackgroundService {
    constructor() {
        this.isInitialized = false;
        this.fileHandler = null;

        this.init();
    }

    async init() {
        try {
            console.log('Background service initializing...');

            // 初始化事件监听器
            this.setupEventListeners();

            // 初始化工具类
            await this.loadUtils();

            this.isInitialized = true;
            console.log('Background service initialized successfully');

        } catch (error) {
            console.error('Failed to initialize background service:', error);
        }
    }

    async loadUtils() {
        try {
            // 动态导入工具类
            const utils = ['data-formatter.js', 'file-handler.js'];

            for (const util of utils) {
                const module = await import(chrome.runtime.getURL(`../utils/${util}`));

                if (util.includes('data-formatter')) {
                    window.DataFormatter = module.DataFormatter || module.default?.DataFormatter;
                } else if (util.includes('file-handler')) {
                    window.FileHandler = module.FileHandler || module.default?.FileHandler;
                }
            }

            this.fileHandler = new FileHandler();

        } catch (error) {
            console.warn('Failed to load utils, using fallback implementations:', error);
            this.fallbackInit();
        }
    }

    fallbackInit() {
        // 如果工具类加载失败，使用简化版本
        this.fileHandler = {
            saveData: async (data, format, filename) => {
                try {
                    const jsonString = JSON.stringify(data, null, 2);
                    const blob = new Blob([jsonString], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);

                    await chrome.downloads.download({
                        url: url,
                        filename: filename || `products_${Date.now()}.json`
                    });

                    return { success: true, filename };
                } catch (error) {
                    throw new Error(`Failed to save data: ${error.message}`);
                }
            }
        };
    }

    setupEventListeners() {
        // 监听来自content script和popup的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // 保持消息通道开放
        });

        // 监听扩展安装/更新事件
        chrome.runtime.onInstalled.addListener((details) => {
            this.handleInstall(details);
        });

        // 监听标签页更新事件
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            this.handleTabUpdate(tabId, changeInfo, tab);
        });

        // 监听存储变化
        chrome.storage.onChanged.addListener((changes, namespace) => {
            this.handleStorageChange(changes, namespace);
        });
    }

    // 处理消息
    async handleMessage(message, sender, sendResponse) {
        try {
            console.log('Background received message:', message.action);

            switch (message.action) {
                case 'scrapingComplete':
                    await this.handleScrapingComplete(message, sender);
                    sendResponse({ success: true });
                    break;

                case 'scrapingError':
                    await this.handleScrapingError(message, sender);
                    sendResponse({ success: true });
                    break;

                case 'scrapingProgress':
                    // 转发进度消息到popup
                    await this.forwardProgressToPopup(message);
                    sendResponse({ success: true });
                    break;

                case 'downloadData':
                    await this.downloadData(message.data, message.filename, message.format);
                    sendResponse({ success: true });
                    break;

                case 'exportAllData':
                    await this.exportAllData(message.format);
                    sendResponse({ success: true });
                    break;

                case 'clearData':
                    await this.clearData();
                    sendResponse({ success: true });
                    break;

                case 'getDataSummary':
                    const summary = await this.getDataSummary();
                    sendResponse({ success: true, data: summary });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Message handling error:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    // 处理抓取完成
    async handleScrapingComplete(message, sender) {
        try {
            console.log('Scraping completed:', message);

            // 显示通知（如果启用）
            await this.showNotification(
                '抓取完成',
                `成功抓取 ${message.count} 个商品数据`,
                'success'
            );

            // 更新徽章
            await this.updateBadge(message.count);

            // 记录统计信息
            await this.recordScrapingStats(message);

        } catch (error) {
            console.error('Failed to handle scraping complete:', error);
        }
    }

    // 处理抓取错误
    async handleScrapingError(message, sender) {
        try {
            console.error('Scraping error:', message.error);

            // 显示错误通知
            await this.showNotification(
                '抓取失败',
                message.error || '未知错误',
                'error'
            );

        } catch (error) {
            console.error('Failed to handle scraping error:', error);
        }
    }

    // 转发进度消息到popup
    async forwardProgressToPopup(message) {
        try {
            // 获取当前活动标签页
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });

            if (tabs.length > 0) {
                // 通过runtime发送消息（popup正在监听）
                chrome.runtime.sendMessage({
                    action: 'scrapingProgress',
                    text: message.text,
                    progress: message.progress
                });
            }
        } catch (error) {
            // Popup可能没有打开，忽略错误
            console.debug('Failed to forward progress message:', error);
        }
    }

    // 下载数据文件
    async downloadData(data, filename, format = 'json') {
        try {
            if (!this.fileHandler) {
                throw new Error('File handler not initialized');
            }

            const result = await this.fileHandler.saveData(data, format, filename);

            console.log('File downloaded successfully:', result);
            return result;

        } catch (error) {
            console.error('Failed to download data:', error);
            throw error;
        }
    }

    // 导出所有数据
    async exportAllData(format = 'json') {
        try {
            const result = await chrome.storage.local.get(['scrapedData']);
            const allData = result.scrapedData || [];

            if (allData.length === 0) {
                throw new Error('没有可导出的数据');
            }

            // 合并所有数据
            const exportData = {
                version: '1.0',
                exportInfo: {
                    exportTime: new Date().toISOString(),
                    totalProducts: allData.reduce((sum, item) => sum + (item.data.products?.length || 1), 0),
                    platforms: [...new Set(allData.map(item => item.platform))],
                    dateRange: {
                        start: Math.min(...allData.map(item => new Date(item.timestamp).getTime())),
                        end: Math.max(...allData.map(item => new Date(item.timestamp).getTime()))
                    }
                },
                data: allData.map(item => item.data)
            };

            const filename = `all_products_export_${new Date().toISOString().slice(0, 10)}.${format}`;
            await this.downloadData(exportData, filename, format);

        } catch (error) {
            console.error('Failed to export all data:', error);
            throw error;
        }
    }

    // 清理数据
    async clearData() {
        try {
            await chrome.storage.local.remove(['scrapedData', 'scrapingStats']);
            await this.updateBadge(0);

            console.log('Data cleared successfully');
        } catch (error) {
            console.error('Failed to clear data:', error);
            throw error;
        }
    }

    // 获取数据摘要
    async getDataSummary() {
        try {
            const result = await chrome.storage.local.get(['scrapedData', 'scrapingStats']);
            const data = result.scrapedData || [];
            const stats = result.scrapingStats || {};

            const summary = {
                totalProducts: data.reduce((sum, item) => sum + (item.data.products?.length || 1), 0),
                totalSessions: data.length,
                platforms: [...new Set(data.map(item => item.platform))],
                latestScrape: data.length > 0 ? data[data.length - 1].timestamp : null,
                storageSize: await this.getStorageSize(),
                stats: stats
            };

            return summary;

        } catch (error) {
            console.error('Failed to get data summary:', error);
            return {
                totalProducts: 0,
                totalSessions: 0,
                platforms: [],
                latestScrape: null,
                storageSize: 0,
                stats: {}
            };
        }
    }

    // 获取存储大小
    async getStorageSize() {
        try {
            const result = await chrome.storage.local.get();
            const jsonString = JSON.stringify(result);
            return new Blob([jsonString]).size;
        } catch (error) {
            return 0;
        }
    }

    // 显示通知
    async showNotification(title, message, type = 'info') {
        try {
            // 检查用户是否启用通知
            const settings = await chrome.storage.sync.get(['scraperSettings']);
            const showNotifications = settings.scraperSettings?.showNotifications !== false;

            if (!showNotifications) {
                return;
            }

            const notificationId = `scraper-${Date.now()}`;

            await chrome.notifications.create(notificationId, {
                type: 'basic',
                iconUrl: chrome.runtime.getURL('icons/icon48.png'),
                title: title,
                message: message
            });

            // 自动清除通知
            setTimeout(() => {
                chrome.notifications.clear(notificationId);
            }, 5000);

        } catch (error) {
            console.warn('Failed to show notification:', error);
        }
    }

    // 更新徽章
    async updateBadge(count) {
        try {
            if (count > 0) {
                await chrome.action.setBadgeText({ text: count.toString() });
                await chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' });
            } else {
                await chrome.action.setBadgeText({ text: '' });
            }
        } catch (error) {
            console.warn('Failed to update badge:', error);
        }
    }

    // 记录抓取统计
    async recordScrapingStats(message) {
        try {
            const result = await chrome.storage.local.get(['scrapingStats']);
            const stats = result.scrapingStats || {
                totalScraped: 0,
                sessions: 0,
                platforms: {},
                lastScrape: null
            };

            stats.totalScraped += message.count;
            stats.sessions += 1;
            stats.lastScrape = new Date().toISOString();

            // 更新平台统计
            if (message.platform) {
                if (!stats.platforms[message.platform]) {
                    stats.platforms[message.platform] = 0;
                }
                stats.platforms[message.platform] += message.count;
            }

            await chrome.storage.local.set({ scrapingStats: stats });

        } catch (error) {
            console.warn('Failed to record scraping stats:', error);
        }
    }

    // 处理扩展安装
    async handleInstall(details) {
        try {
            if (details.reason === 'install') {
                console.log('Extension installed for the first time');

                // 设置默认设置
                await chrome.storage.sync.set({
                    scraperSettings: {
                        format: 'json',
                        fields: ['basic', 'sales', 'images'],
                        filenamePattern: 'timestamp',
                        autoScrape: false,
                        showNotifications: true
                    }
                });

                // 显示欢迎通知
                await this.showNotification(
                    '欢迎使用电商数据抓取器',
                    '点击插件图标开始使用',
                    'info'
                );

            } else if (details.reason === 'update') {
                console.log('Extension updated to version:', chrome.runtime.getManifest().version);
            }
        } catch (error) {
            console.error('Failed to handle install:', error);
        }
    }

    // 处理标签页更新
    async handleTabUpdate(tabId, changeInfo, tab) {
        try {
            // 只处理页面完全加载的情况
            if (changeInfo.status === 'complete' && tab.url) {
                // 检查是否为支持的电商网站
                const supportedSites = ['taobao.com', 'tmall.com', 'jd.com'];
                const isSupported = supportedSites.some(site => tab.url.includes(site));

                if (isSupported) {
                    // 可以在这里添加自动检测逻辑
                    console.log('Supported ecommerce site detected:', tab.url);
                }
            }
        } catch (error) {
            console.error('Failed to handle tab update:', error);
        }
    }

    // 处理存储变化
    async handleStorageChange(changes, namespace) {
        try {
            if (namespace === 'sync' && changes.scraperSettings) {
                console.log('Settings updated:', changes.scraperSettings.newValue);
            }

            if (namespace === 'local' && changes.scrapedData) {
                const newCount = changes.scrapedData.newValue?.length || 0;
                await this.updateBadge(newCount);
            }
        } catch (error) {
            console.error('Failed to handle storage change:', error);
        }
    }

    // 定期清理旧数据
    async scheduleCleanup() {
        try {
            // 每天清理一次超过30天的数据
            const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);

            const result = await chrome.storage.local.get(['scrapedData']);
            const data = result.scrapedData || [];

            const filteredData = data.filter(item => {
                const itemDate = new Date(item.timestamp).getTime();
                return itemDate > thirtyDaysAgo;
            });

            if (filteredData.length !== data.length) {
                await chrome.storage.local.set({ scrapedData: filteredData });
                console.log(`Cleaned up ${data.length - filteredData.length} old records`);
            }

        } catch (error) {
            console.error('Failed to schedule cleanup:', error);
        }
    }
}

// 初始化后台服务
const backgroundService = new BackgroundService();

// 设置定期清理任务
setInterval(() => {
    backgroundService.scheduleCleanup();
}, 24 * 60 * 60 * 1000); // 每24小时执行一次

// 导出供调试使用
self.backgroundService = backgroundService;