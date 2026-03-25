// 诊断脚本 - 在Word插件的F12控制台中运行

console.log('=== 诊断开始 ===');

// 1. 检查当前页面地址
console.log('1. 当前页面地址:', window.location.href);

// 2. 检查API_BASE_URL配置
console.log('2. localStorage内容:', {
    token: localStorage.getItem('proofread_token'),
    logged_in: localStorage.getItem('proofread_logged_in')
});

// 3. 测试登录API
async function testLoginAPI() {
    console.log('3. 开始测试登录API...');
    
    try {
        console.log('发送请求到: /api/auth/login');
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: 'testuser', password: '123456' })
        });
        
        console.log('响应状态:', response.status, response.statusText);
        console.log('响应头:', Object.fromEntries([...response.headers.entries()]));
        
        const text = await response.text();
        console.log('响应原始内容:', text);
        
        try {
            const data = JSON.parse(text);
            console.log('响应JSON:', data);
        } catch (e) {
            console.log('无法解析为JSON');
        }
    } catch (error) {
        console.error('请求失败:', error);
        console.error('错误详情:', {
            name: error.name,
            message: error.message,
            stack: error.stack
        });
    }
}

testLoginAPI();

console.log('=== 诊断结束 ===');
console.log('请将上面的输出截图发送给开发者');
