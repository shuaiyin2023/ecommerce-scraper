class PopupController {
    constructor() {
        this.isScraping = false;
        this.currentTab = null;
        this.settings = {
            format: 'json',
            fields: ['basic', 'sales', 'images'],
            filenamePattern: 'timestamp',
            autoScrape: false,
            showNotifications: true
        };

        this.init();
    }

    async init() {
        await this.loadSettings();
        await this.getCurrentTab();
        this.bindEvents();
        this.updateUI();
        this.checkCurrentPage();
        this.loadRecentData();
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get(['scraperSettings']);
            if (result.scraperSettings) {
                this.settings = { ...this.settings, ...result.scraperSettings };
            }
        } catch (error) {
            console.error('Failed to load settings:', error);
        }
    }

    async saveSettings() {
        try {
            await chrome.storage.sync.set({ scraperSettings: this.settings });
        } catch (error) {
            console.error('Failed to save settings:', error);
        }
    }

    async getCurrentTab() {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            this.currentTab = tabs[0];
        } catch (error) {
            console.error('Failed to get current tab:', error);
        }
    }

    bindEvents() {
        // 主要操作按钮
        document.getElementById('scrape-btn').addEventListener('click', () => this.startScraping());
        document.getElementById('view-data-btn').addEventListener('click', () => this.viewData());
        document.getElementById('settings-btn').addEventListener('click', () => this.showSettings());

        // 设置面板
        document.getElementById('close-settings').addEventListener('click', () => this.hideSettings());
        document.getElementById('save-settings').addEventListener('click', () => this.saveAndCloseSettings());
        document.getElementById('reset-settings').addEventListener('click', () => this.resetSettings());

        // 格式选择
        document.querySelectorAll('input[name="format"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.settings.format = e.target.value;
                }
            });
        });

        // 字段选择
        document.querySelectorAll('input[name="fields"]').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const value = e.target.value;
                if (e.target.checked) {
                    if (!this.settings.fields.includes(value)) {
                        this.settings.fields.push(value);
                    }
                } else {
                    this.settings.fields = this.settings.fields.filter(field => field !== value);
                }
            });
        });

        // 文件名模式
        document.getElementById('filename-pattern').addEventListener('change', (e) => {
            this.settings.filenamePattern = e.target.value;
        });

        // 其他选项
        document.getElementById('auto-scrape').addEventListener('change', (e) => {
            this.settings.autoScrape = e.target.checked;
        });

        document.getElementById('show-notifications').addEventListener('change', (e) => {
            this.settings.showNotifications = e.target.checked;
        });

        // 监听来自background script的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleBackgroundMessage(message, sender, sendResponse);
        });
    }

    async checkCurrentPage() {
        if (!this.currentTab) return;

        const platform = this.detectPlatform(this.currentTab.url);
        const platformEl = document.getElementById('platform');
        const statusEl = document.getElementById('platform-status');
        const scrapeBtn = document.getElementById('scrape-btn');

        if (platform) {
            platformEl.textContent = platform;
            statusEl.className = 'status-icon success';
            statusEl.textContent = '✓';
            scrapeBtn.disabled = false;

            // 尝试获取商品预览信息
            this.getProductPreview();
        } else {
            platformEl.textContent = '不支持的网站';
            statusEl.className = 'status-icon error';
            statusEl.textContent = '✗';
            scrapeBtn.disabled = true;
        }
    }

    detectPlatform(url) {
        const platforms = {
            'taobao.com': '淘宝',
            'tmall.com': '天猫',
            'jd.com': '京东',
            'pinduoduo.com': '拼多多',
            'suning.com': '苏宁易购'
        };

        for (const [domain, name] of Object.entries(platforms)) {
            if (url.includes(domain)) {
                return name;
            }
        }
        return null;
    }

    async getProductPreview() {
        try {
            const response = await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'getProductPreview'
            });

            if (response && response.success) {
                const preview = response.data;
                const previewEl = document.getElementById('product-preview');
                const titleEl = document.getElementById('product-title');
                const priceEl = document.getElementById('product-price');

                titleEl.textContent = preview.title || '无法获取标题';
                priceEl.textContent = preview.price || '无法获取价格';
                previewEl.style.display = 'block';
            }
        } catch (error) {
            console.error('Failed to get product preview:', error);
        }
    }

    async startScraping() {
        if (this.isScraping) return;

        this.isScraping = true;
        this.updateScrapingUI(true);

        try {
            const response = await chrome.tabs.sendMessage(this.currentTab.id, {
                action: 'startScraping',
                settings: this.settings
            });

            if (response && response.success) {
                this.showProgress('正在抓取数据...', 20);
                // 实际的抓取过程会在content script中进行
            } else {
                throw new Error(response?.error || '抓取失败');
            }
        } catch (error) {
            console.error('Scraping failed:', error);
            this.showError(error.message);
            this.isScraping = false;
            this.updateScrapingUI(false);
        }
    }

    async viewData() {
        try {
            const result = await chrome.storage.local.get(['scrapedData']);
            if (result.scrapedData && result.scrapedData.length > 0) {
                // 下载最新的数据文件
                const latestData = result.scrapedData[result.scrapedData.length - 1];
                this.downloadData(latestData.data, latestData.filename);
            } else {
                this.showError('暂无抓取数据');
            }
        } catch (error) {
            console.error('Failed to view data:', error);
            this.showError('无法获取数据');
        }
    }

    showSettings() {
        this.updateSettingsUI();
        document.getElementById('settings-panel').style.display = 'flex';
    }

    hideSettings() {
        document.getElementById('settings-panel').style.display = 'none';
    }

    updateSettingsUI() {
        // 更新格式选择
        document.querySelector(`input[name="format"][value="${this.settings.format}"]`).checked = true;

        // 更新字段选择
        document.querySelectorAll('input[name="fields"]').forEach(checkbox => {
            checkbox.checked = this.settings.fields.includes(checkbox.value);
        });

        // 更新文件名模式
        document.getElementById('filename-pattern').value = this.settings.filenamePattern;

        // 更新其他选项
        document.getElementById('auto-scrape').checked = this.settings.autoScrape;
        document.getElementById('show-notifications').checked = this.settings.showNotifications;
    }

    async saveAndCloseSettings() {
        await this.saveSettings();
        this.hideSettings();
        this.showSuccess('设置已保存');
    }

    async resetSettings() {
        this.settings = {
            format: 'json',
            fields: ['basic', 'sales', 'images'],
            filenamePattern: 'timestamp',
            autoScrape: false,
            showNotifications: true
        };
        await this.saveSettings();
        this.updateSettingsUI();
        this.showSuccess('设置已重置');
    }

    updateScrapingUI(isScraping) {
        const scrapeBtn = document.getElementById('scrape-btn');
        const progressSection = document.getElementById('progress-section');

        if (isScraping) {
            scrapeBtn.disabled = true;
            scrapeBtn.innerHTML = '<span class="btn-icon">⏳</span>抓取中...';
            progressSection.style.display = 'block';
        } else {
            scrapeBtn.disabled = false;
            scrapeBtn.innerHTML = '<span class="btn-icon">🎯</span>开始抓取';
            progressSection.style.display = 'none';
        }
    }

    showProgress(text, progress) {
        document.getElementById('progress-text').textContent = text;
        document.getElementById('progress-fill').style.width = `${progress}%`;
    }

    showSuccess(message) {
        document.getElementById('status').textContent = message;
        setTimeout(() => {
            document.getElementById('status').textContent = '准备就绪';
        }, 3000);
    }

    showError(message) {
        document.getElementById('status').textContent = `错误: ${message}`;
        document.getElementById('status').style.color = '#e74c3c';
        setTimeout(() => {
            document.getElementById('status').textContent = '准备就绪';
            document.getElementById('status').style.color = '#333';
        }, 5000);
    }

    async loadRecentData() {
        try {
            const result = await chrome.storage.local.get(['scrapedData']);
            if (result.scrapedData && result.scrapedData.length > 0) {
                const recentData = result.scrapedData.slice(-3).reverse();
                this.displayRecentData(recentData);
            }
        } catch (error) {
            console.error('Failed to load recent data:', error);
        }
    }

    displayRecentData(data) {
        const recentEl = document.getElementById('recent-data');
        const listEl = document.getElementById('recent-list');

        recentEl.style.display = 'block';
        listEl.innerHTML = '';

        data.forEach(item => {
            const itemEl = document.createElement('div');
            itemEl.className = 'recent-item';
            itemEl.innerHTML = `
                <div class="recent-item-title">${item.productTitle || '未知商品'}</div>
                <div class="recent-item-time">${new Date(item.timestamp).toLocaleString()}</div>
            `;
            itemEl.addEventListener('click', () => {
                this.downloadData(item.data, item.filename);
            });
            listEl.appendChild(itemEl);
        });
    }

    async downloadData(data, filename) {
        try {
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Failed to download data:', error);
            this.showError('下载失败');
        }
    }

    handleBackgroundMessage(message, sender, sendResponse) {
        switch (message.action) {
            case 'scrapingProgress':
                this.showProgress(message.text, message.progress);
                break;
            case 'scrapingComplete':
                this.isScraping = false;
                this.updateScrapingUI(false);
                this.showSuccess(`抓取完成！已保存 ${message.count} 个商品`);
                this.loadRecentData();
                break;
            case 'scrapingError':
                this.isScraping = false;
                this.updateScrapingUI(false);
                this.showError(message.error);
                break;
        }
    }

    updateUI() {
        this.updateScrapingUI(false);
        this.updateSettingsUI();
    }
}

// 初始化Popup
document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
});