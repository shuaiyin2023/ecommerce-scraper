// 插件测试脚本
const fs = require('fs');
const path = require('path');

console.log('🧪 开始测试插件...\n');

// 检查必需文件
const requiredFiles = [
    'manifest.json',
    'popup/popup.html',
    'popup/popup.css',
    'popup/popup.js',
    'content/content.js',
    'background/background.js',
    'utils/site-detector.js',
    'utils/data-formatter.js',
    'utils/file-handler.js',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png',
    'privacy-policy.html',
    'README.md'
];

console.log('📁 检查必需文件...');
let missingFiles = [];
requiredFiles.forEach(file => {
    const filePath = path.join(__dirname, file);
    if (fs.existsSync(filePath)) {
        console.log(`✅ ${file}`);
    } else {
        console.log(`❌ ${file} - 文件不存在`);
        missingFiles.push(file);
    }
});

if (missingFiles.length > 0) {
    console.log('\n❌ 缺少以下必需文件:');
    missingFiles.forEach(file => console.log(`   - ${file}`));
    process.exit(1);
}

console.log('\n🔍 验证manifest.json...');
try {
    const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));

    // 检查必需字段
    const requiredFields = ['manifest_version', 'name', 'version', 'description'];
    requiredFields.forEach(field => {
        if (!manifest[field]) {
            throw new Error(`Missing required field: ${field}`);
        }
    });

    // 检查权限
    const permissions = manifest.permissions || [];
    console.log(`📋 权限列表: ${permissions.join(', ')}`);

    // 检查主机权限
    const hostPermissions = manifest.host_permissions || [];
    console.log(`🌐 主机权限: ${hostPermissions.join(', ')}`);

    console.log('✅ manifest.json 验证通过');
} catch (error) {
    console.log(`❌ manifest.json 错误: ${error.message}`);
    process.exit(1);
}

console.log('\n🎨 检查图标文件...');
const iconSizes = [16, 48, 128];
iconSizes.forEach(size => {
    const iconPath = path.join(__dirname, `icons/icon${size}.png`);
    if (fs.existsSync(iconPath)) {
        const stats = fs.statSync(iconPath);
        console.log(`✅ icon${size}.png (${stats.size} bytes)`);
    } else {
        console.log(`❌ icon${size}.png 不存在`);
    }
});

console.log('\n📄 检查HTML文件...');
try {
    const popupHtml = fs.readFileSync('popup/popup.html', 'utf8');
    if (popupHtml.includes('popup.js')) {
        console.log('✅ popup.html 正确引用了 popup.js');
    } else {
        console.log('⚠️  popup.html 可能缺少 popup.js 引用');
    }

    if (popupHtml.includes('popup.css')) {
        console.log('✅ popup.html 正确引用了 popup.css');
    } else {
        console.log('⚠️  popup.html 可能缺少 popup.css 引用');
    }
} catch (error) {
    console.log(`❌ HTML文件检查失败: ${error.message}`);
}

console.log('\n🔧 检查JavaScript文件...');
const jsFiles = [
    'popup/popup.js',
    'content/content.js',
    'background/background.js',
    'utils/site-detector.js',
    'utils/data-formatter.js',
    'utils/file-handler.js'
];

jsFiles.forEach(file => {
    try {
        const content = fs.readFileSync(file, 'utf8');
        const lineCount = content.split('\n').length;
        console.log(`✅ ${file} (${lineCount} 行)`);
    } catch (error) {
        console.log(`❌ ${file} 读取失败: ${error.message}`);
    }
});

console.log('\n📊 插件统计信息:');
const totalSize = calculateTotalSize(__dirname);
console.log(`📦 总大小: ${formatBytes(totalSize)}`);

console.log('\n🎯 插件测试总结:');
console.log('✅ 所有必需文件存在');
console.log('✅ manifest.json 格式正确');
console.log('✅ 基本文件结构完整');
console.log('\n🚀 插件可以开始测试了！');
console.log('\n📋 下一步操作:');
console.log('1. 打开 Chrome 浏览器');
console.log('2. 访问 chrome://extensions/');
console.log('3. 开启"开发者模式"');
console.log('4. 点击"加载已解压的扩展程序"');
console.log('5. 选择此文件夹');

function calculateTotalSize(dirPath) {
    let totalSize = 0;
    const files = fs.readdirSync(dirPath);

    files.forEach(file => {
        const filePath = path.join(dirPath, file);
        const stats = fs.statSync(filePath);

        if (stats.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
            totalSize += calculateTotalSize(filePath);
        } else if (stats.isFile()) {
            totalSize += stats.size;
        }
    });

    return totalSize;
}

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}