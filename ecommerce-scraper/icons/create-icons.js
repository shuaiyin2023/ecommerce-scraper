// 图标生成脚本 - 在浏览器控制台运行以生成图标

function createIcon(size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 背景渐变
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, '#667eea');
    gradient.addColorStop(1, '#764ba2');

    // 绘制圆角矩形背景
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, size * 0.2);
    ctx.fill();

    // 绘制购物车图标
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = size * 0.05;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 购物车轮廓
    ctx.beginPath();
    ctx.moveTo(size * 0.25, size * 0.3);
    ctx.lineTo(size * 0.35, size * 0.3);
    ctx.lineTo(size * 0.4, size * 0.6);
    ctx.lineTo(size * 0.75, size * 0.6);
    ctx.lineTo(size * 0.8, size * 0.35);
    ctx.lineTo(size * 0.4, size * 0.35);
    ctx.stroke();

    // 购物车轮子
    ctx.beginPath();
    ctx.arc(size * 0.45, size * 0.7, size * 0.05, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(size * 0.7, size * 0.7, size * 0.05, 0, Math.PI * 2);
    ctx.fill();

    // 数据点（表示数据抓取）
    const dotSize = size * 0.03;
    const dots = [
        [size * 0.6, size * 0.25],
        [size * 0.7, size * 0.2],
        [size * 0.75, size * 0.3]
    ];

    dots.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, dotSize, 0, Math.PI * 2);
        ctx.fill();
    });

    return canvas;
}

// 生成所有尺寸的图标
const sizes = [16, 48, 128];
sizes.forEach(size => {
    const canvas = createIcon(size);
    const dataUrl = canvas.toDataURL('image/png');

    console.log(`Icon ${size}x${size}:`, dataUrl);

    // 创建下载链接
    const a = document.createElement('a');
    a.download = `icon${size}.png`;
    a.href = dataUrl;
    a.click();
});

console.log('Icons created!');