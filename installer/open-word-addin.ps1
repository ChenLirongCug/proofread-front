# 安装后自动打开 Word 加载项对话框
# 此脚本会启动 Word 并尝试打开"我的加载项"对话框

param(
    [switch]$Silent = $false
)

if (!$Silent) {
    Write-Host "正在启动 Word 并打开加载项对话框..." -ForegroundColor Green
}

try {
    # 创建 Word 应用程序对象
    $word = New-Object -ComObject Word.Application
    $word.Visible = $true
    
    # 创建新文档
    $doc = $word.Documents.Add()
    
    # 等待 Word 完全加载
    Start-Sleep -Seconds 2
    
    # 尝试打开加载项对话框
    # 使用 Word 的内置命令打开"我的加载项"对话框
    try {
        # 方法1：使用CommandBars执行插入加载项命令
        $word.CommandBars.ExecuteMso("InsertAppsForOffice")
    } catch {
        try {
            # 方法2：使用Application.Run执行宏命令
            $word.Run("InsertOfficeAddIn")
        } catch {
            # 如果自动打开失败，显示提示信息
            if (!$Silent) {
                $message = "请按照以下步骤手动添加插件：`n`n" +
                          "1. 在 Word 中点击【插入】选项卡`n" +
                          "2. 点击【我的加载项】`n" +
                          "3. 选择【共享文件夹】标签`n" +
                          "4. 找到【芝麻放大镜】并点击【添加】"
                
                [System.Windows.Forms.MessageBox]::Show($message, "芝麻放大镜 - 添加插件", 
                    [System.Windows.Forms.MessageBoxButtons]::OK, 
                    [System.Windows.Forms.MessageBoxIcon]::Information)
            }
        }
    }
    
    if (!$Silent) {
        Write-Host "Word 已启动" -ForegroundColor Green
        Write-Host "请在弹出的对话框中找到【芝麻放大镜】并点击【添加】" -ForegroundColor Yellow
    }
    
} catch {
    if (!$Silent) {
        Write-Host "无法自动打开对话框：$($_.Exception.Message)" -ForegroundColor Red
        Write-Host ""
        Write-Host "请手动打开 Word，然后：" -ForegroundColor Yellow
        Write-Host "  1. 点击【插入】→【我的加载项】" -ForegroundColor Yellow
        Write-Host "  2. 选择【共享文件夹】" -ForegroundColor Yellow
        Write-Host "  3. 点击【芝麻放大镜】→【添加】" -ForegroundColor Yellow
    }
}
