/*
 * Copyright (c) Microsoft Corporation. All rights reserved. Licensed under the MIT license.
 * See LICENSE in the project root for license information.
 */

/* global Office */

Office.onReady(() => {
  // 确保 Office 已准备好
  console.log('[Commands.ts] Office.onReady - commands.html已加载');
});

function onContextMenuProof(event: Office.AddinCommands.Event) {
  console.log('[Commands.ts] ✓ 右键菜单被点击！onContextMenuProof 函数被调用');
  try {
    // 获取选中的文本
    console.log('[Commands.ts] 开始获取选中文本...');
    Office.context.document.getSelectedDataAsync(
      Office.CoercionType.Text,
      (result) => {
        console.log('[Commands.ts] getSelectedDataAsync回调执行，状态:', result.status);
        if (result.status === Office.AsyncResultStatus.Succeeded) {
          const selectedText = result.value || '测试：右键菜单被点击';
          console.log('[Commands.ts] 获取到文本:', selectedText.substring(0, 50), '...长度:', selectedText.length);
          // 保存到 settings
          Office.context.document.settings.set('proofread_selection', selectedText);
          Office.context.document.settings.set('proofread_trigger_time', new Date().getTime());
          console.log('[Commands.ts] 已保存到 document.settings，准备调用saveAsync...');
          Office.context.document.settings.saveAsync((saveResult) => {
            if (saveResult.status === Office.AsyncResultStatus.Succeeded) {
              console.log('[Commands.ts] ✓ settings保存成功');
            } else {
              console.error('[Commands.ts] ✗ settings保存失败:', saveResult.error);
            }
            // 尝试通知已打开的任务窗格（如果存在）
            try {
              if ((Office as any).addin && (Office as any).addin.showAsTaskpane) {
                console.log('[Commands.ts] 调用 showAsTaskpane...');
                Office.addin.showAsTaskpane();
              }
            } catch (e) {
              // 任务窗格可能已打开，忽略错误
              console.log('[Commands.ts] showAsTaskpane调用:', e);
            }
            // 完成事件
            console.log('[Commands.ts] 调用 event.completed()');
            event.completed();
          });
        } else {
          console.error('[Commands.ts] ✗ 获取选中文本失败:', result.error);
          event.completed();
        }
      }
    );
  } catch (error) {
    console.error('[Commands.ts] ✗ onContextMenuProof 异常:', error);
    event.completed();
  }
}

// 注册函数（必须在全局作用域）
console.log('[Commands.ts] 准备注册 onContextMenuProof 函数...');
Office.actions.associate('onContextMenuProof', onContextMenuProof);
console.log('[Commands.ts] ✓ onContextMenuProof 函数已注册');
