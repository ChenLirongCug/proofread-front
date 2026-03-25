// 芝麻放大镜充值页面额度显示补丁 - 增强版
(function() {
  'use strict';
  
  console.log('🔧 patch.js 开始加载...');
  
  // 定义更新函数
  function updateRechargePageQuotaDisplay() {
    console.log('📝 updateRechargePageQuotaDisplay 被调用');
    const quotaText = document.getElementById('recharge-quota-text');
    const quotaStatusText = document.getElementById('recharge-quota-status');
    
    if (!quotaText || !quotaStatusText) {
      console.warn('⚠️ 找不到quota元素', {quotaText: !!quotaText, quotaStatusText: !!quotaStatusText});
      return;
    }
    
    try {
      const balance = parseInt(window.localStorage.getItem('proofread_token_balance') || '0', 10);
      const cachedMac = window.localStorage.getItem('proofread_user') || window.localStorage.getItem('device_mac') || '';
      
      console.log('💰 余额信息:', {balance, cachedMac});
      
      quotaText.textContent = `剩余审核字数：${balance.toLocaleString()}`;
      quotaStatusText.textContent = cachedMac ? `账号：${cachedMac}` : '';
      
      // 根据余额设置颜色
      if (balance > 10000) {
        quotaText.style.color = '#52c41a';
      } else if (balance > 1000) {
        quotaText.style.color = '#666';
      } else if (balance > 0) {
        quotaText.style.color = '#faad14';
      } else {
        quotaText.style.color = '#ff4d4f';
      }
      
      console.log('✅ 额度显示已更新');
    } catch (error) {
      console.error('获取充值页面额度失败:', error);
      quotaText.textContent = '获取额度失败';
    }
  }
  
  // 保存到全局作用域
  window.updateRechargePageQuotaDisplay = updateRechargePageQuotaDisplay;
  
  // 监听充值页面的显示
  const observer = new MutationObserver(function(mutations) {
    mutations.forEach(function(mutation) {
      if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
        const element = mutation.target;
        if (element.id === 'recharge-page' && element.style.display === 'block') {
          console.log('📂 充值页面已显示，更新额度...');
          setTimeout(function() {
            console.log('⏱️ 延迟执行更新');
            updateRechargePageQuotaDisplay();
          }, 50);
        }
      }
    });
  });
  
  // 初始化观察器
  function initObserver() {
    console.log('🔍 初始化观察器...');
    const rechargePage = document.getElementById('recharge-page');
    if (rechargePage) {
      console.log('✓ recharge-page 找到，启动观察');
      observer.observe(rechargePage, {
        attributes: true,
        attributeFilter: ['style']
      });
    } else {
      console.warn('✗ recharge-page 未找到');
    }
  }
  
  // 等待DOM加载完成后启动观察器
  if (document.readyState === 'loading') {
    console.log('⏳ 文档正在加载...');
    document.addEventListener('DOMContentLoaded', function() {
      console.log('📄 DOMContentLoaded 事件触发');
      initObserver();
      // 立即尝试更新一次
      setTimeout(updateRechargePageQuotaDisplay, 200);
    });
  } else {
    console.log('✓ 文档已加载，直接初始化');
    initObserver();
    // 立即尝试更新一次
    setTimeout(updateRechargePageQuotaDisplay, 100);
  }
  
  // 定期检查并更新显示的额度信息（每2秒）
  setInterval(function() {
    const rechargePage = document.getElementById('recharge-page');
    if (rechargePage && rechargePage.style.display === 'block') {
      updateRechargePageQuotaDisplay();
    }
  }, 2000);
  
  console.log('✅ 芝麻放大镜充值页面额度显示补丁已加载');
})();
