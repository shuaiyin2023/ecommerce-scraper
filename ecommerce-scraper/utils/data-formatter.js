class DataFormatter {
    constructor() {
        this.version = '1.0';
    }

    // 格式化商品数据
    formatProductData(rawData, platform, settings = {}) {
        const timestamp = new Date().toISOString();

        const formattedData = {
            version: this.version,
            metadata: {
                scrapeTime: timestamp,
                platform: platform,
                url: rawData.url || window.location.href,
                scraperVersion: '1.0.0',
                settings: settings
            },
            product: {}
        };

        // 基本信息字段
        if (settings.fields?.includes('basic') || !settings.fields) {
            formattedData.product = {
                ...formattedData.product,
                ...this.formatBasicInfo(rawData)
            };
        }

        // 销售信息字段
        if (settings.fields?.includes('sales') || !settings.fields) {
            formattedData.product = {
                ...formattedData.product,
                ...this.formatSalesInfo(rawData)
            };
        }

        // 图片字段
        if (settings.fields?.includes('images') || !settings.fields) {
            formattedData.product = {
                ...formattedData.product,
                ...this.formatImages(rawData)
            };
        }

        // 详情字段
        if (settings.fields?.includes('details') || !settings.fields) {
            formattedData.product = {
                ...formattedData.product,
                ...this.formatDetails(rawData)
            };
        }

        // 店铺信息
        if (rawData.shopName || rawData.sellerId) {
            formattedData.product = {
                ...formattedData.product,
                ...this.formatSellerInfo(rawData)
            };
        }

        // 库存信息（如果有的话）
        if (rawData.inStock !== undefined || rawData.stockQuantity) {
            formattedData.product.availability = this.formatAvailability(rawData);
        }

        return this.cleanData(formattedData);
    }

    // 格式化基本信息
    formatBasicInfo(rawData) {
        const basic = {
            id: rawData.id,
            title: this.cleanText(rawData.title),
            price: this.formatPrice(rawData.price),
            currency: rawData.currency || 'CNY',
            symbol: rawData.symbol || '¥'
        };

        // 原价（如果有）
        if (rawData.originalPrice) {
            basic.originalPrice = this.formatPrice(rawData.originalPrice);
        }

        return { basic };
    }

    // 格式化销售信息
    formatSalesInfo(rawData) {
        const sales = {};

        if (rawData.monthlySales !== undefined) {
            sales.monthly = this.parseNumber(rawData.monthlySales);
        }

        if (rawData.totalSales !== undefined) {
            sales.total = this.parseNumber(rawData.totalSales);
        }

        if (rawData.rating !== undefined) {
            sales.rating = this.parseNumber(rawData.rating);
        }

        if (rawData.reviewCount !== undefined) {
            sales.reviewCount = this.parseNumber(rawData.reviewCount);
        }

        return sales ? { sales } : {};
    }

    // 格式化图片信息
    formatImages(rawData) {
        const images = {};

        if (rawData.mainImage) {
            if (typeof rawData.mainImage === 'string') {
                images.main = this.normalizeImageUrl(rawData.mainImage);
            } else if (Array.isArray(rawData.mainImage)) {
                images.main = rawData.mainImage[0] ? this.normalizeImageUrl(rawData.mainImage[0]) : null;
            }
        }

        if (rawData.gallery && Array.isArray(rawData.gallery)) {
            images.gallery = rawData.gallery
                .map(img => this.normalizeImageUrl(typeof img === 'string' ? img : img.url))
                .filter(url => url);
        }

        if (rawData.videoUrl) {
            images.video = rawData.videoUrl;
        }

        return images ? { images } : {};
    }

    // 格式化详情信息
    formatDetails(rawData) {
        const details = {};

        if (rawData.description) {
            details.description = {
                short: this.extractShortDescription(rawData.description),
                details: rawData.description
            };
        }

        if (rawData.specifications) {
            details.specifications = this.parseSpecifications(rawData.specifications);
        }

        if (rawData.brand) {
            details.brand = rawData.brand;
        }

        if (rawData.category) {
            details.category = rawData.category;
        }

        return details ? { details } : {};
    }

    // 格式化卖家信息
    formatSellerInfo(rawData) {
        const seller = {};

        if (rawData.shopName) {
            seller.shopName = this.cleanText(rawData.shopName);
        }

        if (rawData.sellerId) {
            seller.id = rawData.sellerId;
        }

        if (rawData.location) {
            seller.location = rawData.location;
        }

        if (rawData.serviceScore) {
            seller.serviceScore = this.parseNumber(rawData.serviceScore);
        }

        return seller ? { seller } : {};
    }

    // 格式化库存信息
    formatAvailability(rawData) {
        const availability = {};

        if (rawData.inStock !== undefined) {
            availability.inStock = Boolean(rawData.inStock);
        }

        if (rawData.stockQuantity !== undefined) {
            availability.stockQuantity = this.parseNumber(rawData.stockQuantity);
        }

        if (rawData.shippingInfo) {
            availability.shippingInfo = rawData.shippingInfo;
        }

        return availability;
    }

    // 格式化价格
    formatPrice(price) {
        if (typeof price === 'number') {
            return parseFloat(price.toFixed(2));
        }

        if (typeof price === 'string') {
            const cleanPrice = price.replace(/[^\d.]/g, '');
            const parsed = parseFloat(cleanPrice);
            return isNaN(parsed) ? null : parseFloat(parsed.toFixed(2));
        }

        return null;
    }

    // 解析数字
    parseNumber(value) {
        if (typeof value === 'number') {
            return value;
        }

        if (typeof value === 'string') {
            const cleanValue = value.replace(/[^\d]/g, '');
            const parsed = parseInt(cleanValue);
            return isNaN(parsed) ? null : parsed;
        }

        return null;
    }

    // 清理文本
    cleanText(text) {
        if (!text) return null;

        return text
            .toString()
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/[\r\n\t]/g, ' ');
    }

    // 提取简短描述
    extractShortDescription(description) {
        if (!description) return null;

        const cleanDesc = this.cleanText(description);
        if (cleanDesc.length <= 100) {
            return cleanDesc;
        }

        return cleanDesc.substring(0, 100) + '...';
    }

    // 解析规格参数
    parseSpecifications(specs) {
        if (typeof specs === 'string') {
            // 尝试解析HTML格式的规格
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = specs;

            const items = [];
            const listItems = tempDiv.querySelectorAll('li');

            listItems.forEach(li => {
                const text = li.textContent.trim();
                if (text.includes('：') || text.includes(':')) {
                    const [key, value] = text.split(/[：:]/).map(s => s.trim());
                    if (key && value) {
                        items.push({ [key]: value });
                    }
                }
            });

            return items.length > 0 ? items : cleanDesc;
        }

        if (Array.isArray(specs)) {
            return specs;
        }

        return specs;
    }

    // 标准化图片URL
    normalizeImageUrl(url) {
        if (!url) return null;

        // 处理相对路径
        if (url.startsWith('//')) {
            return 'https:' + url;
        }

        if (url.startsWith('/')) {
            return new URL(url, window.location.origin).href;
        }

        // 移除尺寸限制参数
        return url
            .replace(/_\d+x\d+\.jpg/g, '.jpg')
            .replace(/_\d+x\d+\.png/g, '.png')
            .replace(/\.jpg_\d+x\d+q\d+/g, '.jpg')
            .replace(/\.png_\d+x\d+q\d+/g, '.png');
    }

    // 清理数据
    cleanData(data) {
        if (Array.isArray(data)) {
            return data.filter(item => item !== null && item !== undefined);
        }

        if (typeof data === 'object' && data !== null) {
            const cleaned = {};
            for (const [key, value] of Object.entries(data)) {
                const cleanedValue = this.cleanData(value);

                // 只保留非空值
                if (cleanedValue !== null && cleanedValue !== undefined && cleanedValue !== '') {
                    // 对于空对象，如果它是对象类型且没有属性，则跳过
                    if (typeof cleanedValue === 'object' && !Array.isArray(cleanedValue) && Object.keys(cleanedValue).length === 0) {
                        continue;
                    }
                    cleaned[key] = cleanedValue;
                }
            }
            return cleaned;
        }

        return data;
    }

    // 生成文件名
    generateFilename(pattern, productData, platform) {
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');

        switch (pattern) {
            case 'product':
                const title = productData.basic?.title || 'product';
                const safeTitle = title.replace(/[^\w\s-]/g, '').substring(0, 30);
                return `${safeTitle}_${timestamp}`;

            case 'platform':
                return `${platform}_products_${timestamp}`;

            case 'timestamp':
            default:
                return `products_${timestamp}`;
        }
    }

    // 格式化批量数据
    formatBatchData(products, platform, settings = {}) {
        const timestamp = new Date().toISOString();

        return {
            version: this.version,
            metadata: {
                scrapeTime: timestamp,
                platform: platform,
                totalProducts: products.length,
                scraperVersion: '1.0.0',
                settings: settings
            },
            products: products.map(product =>
                this.formatProductData(product, platform, settings).product
            )
        };
    }

    // 验证数据完整性
    validateProductData(data) {
        const errors = [];
        const warnings = [];

        // 必需字段检查
        const required = ['product.basic.title', 'product.basic.price'];
        for (const field of required) {
            const value = this.getNestedValue(data, field);
            if (!value) {
                errors.push(`Missing required field: ${field}`);
            }
        }

        // 数据类型检查
        if (data.product?.basic?.price && typeof data.product.basic.price !== 'number') {
            errors.push('Price should be a number');
        }

        if (data.product?.sales?.rating && data.product.sales.rating > 5) {
            warnings.push('Rating seems to be greater than 5');
        }

        return {
            isValid: errors.length === 0,
            errors,
            warnings
        };
    }

    // 获取嵌套对象值
    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : null;
        }, obj);
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataFormatter;
} else if (typeof window !== 'undefined') {
    window.DataFormatter = DataFormatter;
}