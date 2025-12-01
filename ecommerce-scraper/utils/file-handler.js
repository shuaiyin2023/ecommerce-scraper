class FileHandler {
    constructor() {
        this.supportedFormats = ['json', 'csv', 'excel'];
    }

    // 根据格式保存数据
    async saveData(data, format = 'json', filename = null) {
        try {
            switch (format.toLowerCase()) {
                case 'json':
                    return await this.saveAsJSON(data, filename);
                case 'csv':
                    return await this.saveAsCSV(data, filename);
                case 'excel':
                    return await this.saveAsExcel(data, filename);
                default:
                    throw new Error(`Unsupported format: ${format}`);
            }
        } catch (error) {
            console.error('Failed to save data:', error);
            throw error;
        }
    }

    // 保存为JSON格式
    async saveAsJSON(data, filename = null) {
        if (!filename) {
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            filename = `products_${timestamp}.json`;
        }

        // 添加导出时间戳
        const exportData = {
            ...data,
            exportInfo: {
                exportTime: new Date().toISOString(),
                format: 'json',
                version: '1.0'
            }
        };

        const jsonString = JSON.stringify(exportData, null, 2);

        // 创建Blob
        const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });

        // 下载文件
        await this.downloadBlob(blob, filename);

        return {
            success: true,
            filename,
            size: blob.size,
            format: 'json'
        };
    }

    // 保存为CSV格式
    async saveAsCSV(data, filename = null) {
        if (!filename) {
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            filename = `products_${timestamp}.csv`;
        }

        // 扁平化数据为CSV
        const flatData = this.flattenProductData(data);

        if (flatData.length === 0) {
            throw new Error('No data to export');
        }

        // 生成CSV内容
        const csvContent = this.generateCSV(flatData);

        // 创建Blob
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });

        // 下载文件
        await this.downloadBlob(blob, filename);

        return {
            success: true,
            filename,
            size: blob.size,
            format: 'csv',
            recordCount: flatData.length
        };
    }

    // 保存为Excel格式（简化版本，实际使用时可能需要第三方库）
    async saveAsExcel(data, filename = null) {
        if (!filename) {
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            filename = `products_${timestamp}.xlsx`;
        }

        // 由于浏览器环境限制，这里保存为CSV格式并建议用户用Excel打开
        // 或者使用在线转换服务
        console.warn('Excel export not fully supported, exporting as CSV instead');
        return await this.saveAsCSV(data, filename.replace('.xlsx', '.csv'));
    }

    // 扁平化产品数据为CSV格式
    flattenProductData(data) {
        const products = data.products || [data.product];

        return products.map(product => {
            const flat = {};

            // 基本信息
            if (product.basic) {
                flat.id = product.basic.id || '';
                flat.title = product.basic.title || '';
                flat.price = product.basic.price || '';
                flat.originalPrice = product.basic.originalPrice || '';
                flat.currency = product.basic.currency || '';
            }

            // 销售信息
            if (product.sales) {
                flat.monthlySales = product.sales.monthly || '';
                flat.totalSales = product.sales.total || '';
                flat.rating = product.sales.rating || '';
                flat.reviewCount = product.sales.reviewCount || '';
            }

            // 图片信息
            if (product.images) {
                flat.mainImage = product.images.main || '';
                flat.imageCount = product.images.gallery ? product.images.gallery.length : '';
                flat.hasVideo = product.images.video ? 'Yes' : 'No';
            }

            // 店铺信息
            if (product.seller) {
                flat.shopName = product.seller.shopName || '';
                flat.sellerId = product.seller.id || '';
                flat.location = product.seller.location || '';
            }

            // 规格信息
            if (product.details && product.details.specifications) {
                flat.specifications = JSON.stringify(product.details.specifications);
            }

            // 可用性
            if (product.availability) {
                flat.inStock = product.availability.inStock ? 'Yes' : 'No';
                flat.stockQuantity = product.availability.stockQuantity || '';
            }

            // 元数据
            flat.platform = data.metadata?.platform || '';
            flat.scrapeTime = data.metadata?.scrapeTime || '';

            return flat;
        });
    }

    // 生成CSV内容
    generateCSV(data) {
        if (data.length === 0) return '';

        // 获取所有字段名
        const headers = Object.keys(data[0]);

        // 生成表头
        const headerRow = headers.map(header => `"${header}"`).join(',');

        // 生成数据行
        const dataRows = data.map(row => {
            return headers.map(header => {
                const value = row[header] || '';
                // 处理包含逗号、引号和换行符的字段
                if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
                    return `"${value.replace(/"/g, '""')}"`;
                }
                return `"${value}"`;
            }).join(',');
        });

        return [headerRow, ...dataRows].join('\n');
    }

    // 下载Blob文件
    async downloadBlob(blob, filename) {
        return new Promise((resolve, reject) => {
            try {
                // 创建下载链接
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';

                // 添加到DOM并触发点击
                document.body.appendChild(a);
                a.click();

                // 清理
                setTimeout(() => {
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                    resolve();
                }, 100);
            } catch (error) {
                reject(error);
            }
        });
    }

    // 读取本地文件
    async readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                try {
                    const content = e.target.result;
                    const fileType = this.detectFileType(file.name);

                    switch (fileType) {
                        case 'json':
                            resolve(JSON.parse(content));
                            break;
                        case 'csv':
                            resolve(this.parseCSV(content));
                            break;
                        default:
                            reject(new Error(`Unsupported file type: ${fileType}`));
                    }
                } catch (error) {
                    reject(new Error(`Failed to parse file: ${error.message}`));
                }
            };

            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    }

    // 检测文件类型
    detectFileType(filename) {
        const extension = filename.split('.').pop().toLowerCase();
        return extension;
    }

    // 解析CSV内容
    parseCSV(content) {
        const lines = content.split('\n').filter(line => line.trim());
        if (lines.length < 2) {
            throw new Error('CSV file must have header and at least one data row');
        }

        // 解析表头
        const headers = this.parseCSVLine(lines[0]);

        // 解析数据行
        const data = lines.slice(1).map(line => {
            const values = this.parseCSVLine(line);
            const row = {};
            headers.forEach((header, index) => {
                row[header] = values[index] || '';
            });
            return row;
        });

        return data;
    }

    // 解析CSV行（简单版本，不考虑复杂的引号转义）
    parseCSVLine(line) {
        return line.split(',').map(field => {
            // 移除引号
            return field.replace(/^"(.*)"$/, '$1').replace(/""/g, '"');
        });
    }

    // 压缩数据（如果数据太大）
    async compressData(data) {
        try {
            // 使用浏览器的压缩API（如果支持）
            if ('CompressionStream' in window) {
                const jsonString = JSON.stringify(data);
                const stream = new CompressionStream('gzip');
                const writer = stream.writable.getWriter();
                const reader = stream.readable.getReader();

                // 写入数据
                writer.write(new TextEncoder().encode(jsonString));
                writer.close();

                // 读取压缩后的数据
                const chunks = [];
                let done = false;

                while (!done) {
                    const { value, done: readerDone } = await reader.read();
                    done = readerDone;
                    if (value) {
                        chunks.push(value);
                    }
                }

                return new Uint8Array(chunks.reduce((acc, chunk) => [...acc, ...chunk], []));
            }

            // 如果不支持压缩，返回原数据
            return data;
        } catch (error) {
            console.warn('Compression not supported, using original data:', error);
            return data;
        }
    }

    // 获取文件大小信息
    getFileSizeInfo(size) {
        if (size < 1024) {
            return `${size} B`;
        } else if (size < 1024 * 1024) {
            return `${(size / 1024).toFixed(2)} KB`;
        } else {
            return `${(size / (1024 * 1024)).toFixed(2)} MB`;
        }
    }

    // 验证数据大小
    validateDataSize(data, maxSize = 50 * 1024 * 1024) { // 默认50MB
        const jsonString = JSON.stringify(data);
        const size = new Blob([jsonString]).size;

        return {
            isValid: size <= maxSize,
            size,
            sizeHuman: this.getFileSizeInfo(size),
            maxSize,
            maxSizeHuman: this.getFileSizeInfo(maxSize)
        };
    }

    // 生成数据摘要
    generateDataSummary(data) {
        const products = data.products || [data.product];
        const platform = data.metadata?.platform || 'unknown';

        return {
            platform,
            productCount: products.length,
            timestamp: data.metadata?.scrapeTime,
            version: data.version,
            hasImages: products.some(p => p.images && p.images.main),
            hasSales: products.some(p => p.sales),
            hasSpecifications: products.some(p => p.details && p.details.specifications)
        };
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FileHandler;
} else if (typeof window !== 'undefined') {
    window.FileHandler = FileHandler;
}