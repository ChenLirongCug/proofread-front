# AppSource 发布完整操作流程

## 📋 目录
1. [前期准备](#前期准备)
2. [注册开发者账户](#注册开发者账户)
3. [准备应用资源](#准备应用资源)
4. [配置生产环境 Manifest](#配置生产环境-manifest)
5. [创建应用包](#创建应用包)
6. [提交到合作伙伴中心](#提交到合作伙伴中心)
7. [应用审核流程](#应用审核流程)
8. [发布后管理](#发布后管理)

---

## 1. 前期准备

### ✅ 必须满足的条件

#### 技术要求
- [x] Manifest 符合 AppSource 规范
- [x] HTTPS 服务器部署（必须）
- [x] 有效的 SSL 证书
- [x] 所有资源可公开访问
- [x] 隐私政策页面
- [x] 服务条款页面
- [x] 技术支持页面

#### 商业要求
- [ ] Microsoft 合作伙伴网络账户
- [ ] 有效的公司或个人开发者账户
- [ ] 应用描述、截图、视频等营销材料
- [ ] 定价策略（免费或付费）

#### 法律要求
- [ ] 隐私政策文档（必须）
- [ ] 服务条款文档（必须）
- [ ] 数据处理说明
- [ ] GDPR 合规声明（如适用）

---

## 2. 注册开发者账户

### 步骤 1：创建 Microsoft 合作伙伴账户

1. **访问合作伙伴中心**
   - 网址：https://partner.microsoft.com/dashboard
   - 点击"注册"

2. **选择账户类型**
   - **公司账户**（推荐）：
     - 需要公司注册信息
     - 需要 DUNS 号码（可免费申请）
     - 验证时间：1-2 周
   - **个人账户**：
     - 需要个人身份验证
     - 验证时间：1-3 天

3. **提交注册信息**
   ```
   公司信息：
   - 公司名称：北京木铎书态信息服务有限责任公司
   - 地址：中国北京
   - 联系人：陈丽蓉
   - 电话：+86 15001168567
   - 邮箱：（公司邮箱）
   ```

4. **支付注册费**
   - 公司账户：约 $99 USD/年
   - 个人账户：约 $19 USD/年
   - 支付方式：信用卡、PayPal

5. **等待验证**
   - 检查邮箱验证链接
   - 可能需要提供额外文件
   - DUNS 验证（公司账户）

### 步骤 2：启用 Office 商店发布权限

1. 登录合作伙伴中心
2. 账户设置 → 开发者设置
3. 启用"Office 和 SharePoint 加载项"
4. 同意发布协议

---

## 3. 准备应用资源

### 3.1 必需的网页资源

#### 隐私政策页面（必须）

创建文件：`privacy-policy.html`

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>芝麻放大镜 - 隐私政策</title>
</head>
<body>
    <h1>芝麻放大镜隐私政策</h1>
    
    <h2>1. 信息收集</h2>
    <p>我们收集以下信息：</p>
    <ul>
        <li>用户账户信息（手机号、邮箱）</li>
        <li>文档审校内容（仅用于提供服务）</li>
        <li>使用统计数据</li>
    </ul>
    
    <h2>2. 信息使用</h2>
    <p>收集的信息仅用于：</p>
    <ul>
        <li>提供文本审校服务</li>
        <li>改进产品质量</li>
        <li>用户支持</li>
    </ul>
    
    <h2>3. 数据安全</h2>
    <p>我们采用以下措施保护您的数据：</p>
    <ul>
        <li>HTTPS 加密传输</li>
        <li>数据库加密存储</li>
        <li>不会与第三方分享您的数据</li>
    </ul>
    
    <h2>4. 联系我们</h2>
    <p>如有隐私问题，请联系：</p>
    <p>邮箱：support@md-yk.com</p>
    <p>电话：+86 15001168567</p>
    
    <p>最后更新：2026年1月</p>
</body>
</html>
```

**部署：**
```bash
scp privacy-policy.html root@123.56.67.218:/var/www/html/
```

**访问：** https://www.md-yk.com/privacy-policy.html

#### 服务条款页面（必须）

创建文件：`terms-of-service.html`

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>芝麻放大镜 - 服务条款</title>
</head>
<body>
    <h1>芝麻放大镜服务条款</h1>
    
    <h2>1. 服务说明</h2>
    <p>芝麻放大镜是一款基于 AI 的智能文本审校工具。</p>
    
    <h2>2. 使用限制</h2>
    <ul>
        <li>仅供合法用途使用</li>
        <li>不得用于批量处理敏感信息</li>
        <li>遵守当地法律法规</li>
    </ul>
    
    <h2>3. 知识产权</h2>
    <p>本软件及相关内容归北京木铎书态信息服务有限责任公司所有。</p>
    
    <h2>4. 免责声明</h2>
    <p>AI 审校结果仅供参考，用户需自行判断并承担责任。</p>
    
    <h2>5. 联系方式</h2>
    <p>公司：北京木铎书态信息服务有限责任公司</p>
    <p>邮箱：support@md-yk.com</p>
    <p>电话：+86 15001168567</p>
    
    <p>最后更新：2026年1月</p>
</body>
</html>
```

#### 技术支持页面

创建文件：`support.html`

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>芝麻放大镜 - 技术支持</title>
</head>
<body>
    <h1>芝麻放大镜技术支持</h1>
    
    <h2>常见问题</h2>
    
    <h3>Q: 如何安装插件？</h3>
    <p>A: 在 Word 中点击"插入" → "获取加载项"，搜索"芝麻放大镜"。</p>
    
    <h3>Q: 插件无法加载？</h3>
    <p>A: 请检查网络连接，确保使用 Office 2016 或更高版本。</p>
    
    <h3>Q: 如何充值 Token？</h3>
    <p>A: 登录后点击"充值"按钮，使用微信支付。</p>
    
    <h2>联系支持团队</h2>
    <p>技术支持：陈丽蓉</p>
    <p>微信：15001168567</p>
    <p>邮箱：support@md-yk.com</p>
    <p>工作时间：周一至周五 9:00-18:00（北京时间）</p>
</body>
</html>
```

---

## 4. 配置生产环境 Manifest

### 4.1 AppSource 专用 Manifest 要求

创建文件：`manifest-appsource.xml`

关键配置：

```xml
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
           xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
           xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
           xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
           xsi:type="TaskPaneApp">
  
  <!-- 必须是唯一的 GUID -->
  <Id>51d7e134-fb87-40e4-ab87-504a1b58d010</Id>
  
  <!-- 版本号 -->
  <Version>1.0.0.0</Version>
  
  <!-- 提供商名称（显示在商店） -->
  <ProviderName>北京木铎书态信息服务有限责任公司</ProviderName>
  
  <!-- 默认语言 -->
  <DefaultLocale>zh-CN</DefaultLocale>
  
  <!-- 显示名称（重要！会显示在 AppSource） -->
  <DisplayName DefaultValue="芝麻放大镜"/>
  
  <!-- 描述（会显示在商店） -->
  <Description DefaultValue="智能文本审校助手，基于AI技术，帮助您快速发现并修正文档中的语法、拼写和表达问题。"/>
  
  <!-- 图标 URL（必须 HTTPS） -->
  <IconUrl DefaultValue="https://www.md-yk.com/assets/icon-32.png"/>
  <HighResolutionIconUrl DefaultValue="https://www.md-yk.com/assets/icon-64.png"/>
  
  <!-- 支持 URL（必须） -->
  <SupportUrl DefaultValue="https://www.md-yk.com/support.html"/>
  
  <!-- 应用域（所有资源必须在这些域下） -->
  <AppDomains>
    <AppDomain>https://www.md-yk.com</AppDomain>
  </AppDomains>
  
  <!-- 支持的 Office 应用 -->
  <Hosts>
    <Host Name="Document"/>
  </Hosts>
  
  <!-- 主页 URL（必须 HTTPS） -->
  <DefaultSettings>
    <SourceLocation DefaultValue="https://www.md-yk.com/taskpane.html"/>
  </DefaultSettings>
  
  <!-- 权限 -->
  <Permissions>ReadWriteDocument</Permissions>
  
  <!-- VersionOverrides 配置 -->
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    
    <!-- 描述 -->
    <Description resid="GetStarted.Description"/>
    
    <!-- 要求集 -->
    <Requirements>
      <Sets DefaultMinVersion="1.1">
        <Set Name="WordApi" MinVersion="1.1"/>
      </Sets>
    </Requirements>
    
    <!-- 资源定义 -->
    <Resources>
      <bt:Images>
        <bt:Image id="Icon.16x16" DefaultValue="https://www.md-yk.com/assets/icon-16.png"/>
        <bt:Image id="Icon.32x32" DefaultValue="https://www.md-yk.com/assets/icon-32.png"/>
        <bt:Image id="Icon.80x80" DefaultValue="https://www.md-yk.com/assets/icon-80.png"/>
      </bt:Images>
      
      <bt:Urls>
        <bt:Url id="GetStarted.LearnMoreUrl" DefaultValue="https://www.md-yk.com/support.html"/>
        <bt:Url id="Commands.Url" DefaultValue="https://www.md-yk.com/commands.html"/>
        <bt:Url id="Taskpane.Url" DefaultValue="https://www.md-yk.com/taskpane.html"/>
      </bt:Urls>
      
      <bt:ShortStrings>
        <bt:String id="GetStarted.Title" DefaultValue="开始使用芝麻放大镜"/>
        <bt:String id="CommandsGroup.Label" DefaultValue="审校助手"/>
        <bt:String id="TaskpaneButton.Label" DefaultValue="芝麻放大镜"/>
      </bt:ShortStrings>
      
      <bt:LongStrings>
        <bt:String id="GetStarted.Description" DefaultValue="芝麻放大镜已成功加载。点击开始标签中的芝麻放大镜按钮开始使用智能审校功能。"/>
        <bt:String id="TaskpaneButton.Tooltip" DefaultValue="点击打开智能审校助手"/>
      </bt:LongStrings>
    </Resources>
    
    <!-- 主机定义 -->
    <Hosts>
      <Host xsi:type="Document">
        <DesktopFormFactor>
          <GetStarted>
            <Title resid="GetStarted.Title"/>
            <Description resid="GetStarted.Description"/>
            <LearnMoreUrl resid="GetStarted.LearnMoreUrl"/>
          </GetStarted>
          
          <FunctionFile resid="Commands.Url"/>
          
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <OfficeTab id="TabHome">
              <Group id="CommandsGroup">
                <Label resid="CommandsGroup.Label"/>
                <Icon>
                  <bt:Image size="16" resid="Icon.16x16"/>
                  <bt:Image size="32" resid="Icon.32x32"/>
                  <bt:Image size="80" resid="Icon.80x80"/>
                </Icon>
                
                <Control xsi:type="Button" id="TaskpaneButton">
                  <Label resid="TaskpaneButton.Label"/>
                  <Supertip>
                    <Title resid="TaskpaneButton.Label"/>
                    <Description resid="TaskpaneButton.Tooltip"/>
                  </Supertip>
                  <Icon>
                    <bt:Image size="16" resid="Icon.16x16"/>
                    <bt:Image size="32" resid="Icon.32x32"/>
                    <bt:Image size="80" resid="Icon.80x80"/>
                  </Icon>
                  <Action xsi:type="ShowTaskpane">
                    <TaskpaneId>ButtonId1</TaskpaneId>
                    <SourceLocation resid="Taskpane.Url"/>
                  </Action>
                </Control>
              </Group>
            </OfficeTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
  </VersionOverrides>
</OfficeApp>
```

### 4.2 验证 Manifest

```bash
# 安装验证工具
npm install -g office-addin-manifest

# 验证 manifest
office-addin-manifest validate manifest-appsource.xml
```

---

## 5. 创建应用包

### 5.1 准备营销材料

#### 应用图标（必需）

规格要求：
- **32x32 px** - PNG，透明背景
- **64x64 px** - PNG，透明背景  
- **128x128 px** - PNG，透明背景
- **256x256 px** - PNG，用于商店展示

确保图标：
- 清晰可辨
- 品牌一致
- 符合 Microsoft 设计规范

#### 应用截图（至少 1 张，最多 5 张）

规格要求：
- 尺寸：1366x768 px 或更高
- 格式：PNG 或 JPG
- 展示核心功能
- 包含中文界面

建议截图：
1. 登录界面
2. 主审校界面
3. 审校结果展示
4. 充值界面
5. 设置界面

#### 宣传视频（可选但推荐）

要求：
- 时长：30-90 秒
- 格式：MP4
- 分辨率：1920x1080
- 上传到 YouTube
- 提供链接

内容建议：
- 0-5秒：产品介绍
- 5-30秒：核心功能演示
- 30-60秒：使用场景展示
- 60-90秒：获取方式

### 5.2 准备应用描述

#### 简短描述（80字符以内）

```
智能文本审校助手，快速发现并修正文档中的语法、拼写和表达问题。
```

#### 详细描述（最多 4000 字符）

```
【产品简介】
芝麻放大镜是一款基于先进 AI 技术的智能文本审校工具，专为中文写作场景设计。无论您是写工作报告、学术论文还是日常文档，芝麻放大镜都能帮助您快速发现并修正文本中的各类问题。

【核心功能】
✓ 智能语法检查 - 自动识别语法错误
✓ 拼写检查 - 发现并纠正拼写错误
✓ 表达优化 - 提供更好的表达建议
✓ 标点符号 - 检查标点使用规范
✓ 全文审校 - 一键审校整篇文档
✓ 选中审校 - 针对选定内容精准审校

【使用场景】
• 商务写作 - 提升商务文档的专业性
• 学术论文 - 确保论文语言的准确性
• 日常办公 - 提高日常文档的质量
• 报告撰写 - 让报告更加清晰流畅

【产品特色】
🚀 即时反馈 - 秒级响应，快速审校
🎯 精准建议 - AI 智能分析，建议准确
💡 易于使用 - 界面简洁，操作便捷
🔒 数据安全 - HTTPS 加密，隐私保护

【系统要求】
• Microsoft Word 2016 或更高版本
• Windows 10/11 或 macOS
• 稳定的网络连接

【定价说明】
• 新用户赠送试用额度
• 按使用量付费，经济实惠
• 支持微信支付，充值便捷

【技术支持】
如有任何问题，请联系我们：
• 邮箱：support@md-yk.com
• 电话：+86 15001168567
• 微信客服：15001168567

【关于我们】
北京木铎书态信息服务有限责任公司致力于为用户提供优质的智能写作辅助工具。我们相信科技能让写作更简单、更高效。

立即安装，体验智能审校的魅力！
```

#### 发行说明

```
版本 1.0.0（2026年1月）

【首次发布】
✓ 智能语法检查
✓ 拼写纠错
✓ 表达优化建议
✓ 全文/选中审校
✓ 用户账户系统
✓ Token 充值功能

【即将推出】
• 更多语言支持
• 自定义词典
• 团队协作功能
• 审校历史记录
```

---

## 6. 提交到合作伙伴中心

### 步骤 1：创建新应用

1. 登录 https://partner.microsoft.com/dashboard
2. Office Store → 概述
3. 点击"创建新应用"
4. 选择"Office 加载项"

### 步骤 2：填写应用信息

#### 基本信息

```
应用名称：芝麻放大镜
应用类型：Office 加载项
主要类别：生产力工具
次要类别：编辑工具
```

#### 支持的平台

勾选：
- [x] Word for Windows
- [x] Word for Mac
- [x] Word for the Web
- [x] Word for iPad

#### 语言

选择：
- [x] 中文（简体）
- [ ] 英语（可选，扩大受众）

### 步骤 3：上传 Manifest

1. 点击"上传 manifest"
2. 选择 `manifest-appsource.xml`
3. 系统会自动验证
4. 确认无错误

### 步骤 4：上传营销材料

#### 图标
- 32x32 图标
- 64x64 图标
- 128x128 图标
- 256x256 商店图标

#### 截图
- 至少 1 张，最多 5 张
- 1366x768 或更高分辨率

#### 视频（可选）
- 粘贴 YouTube 链接

### 步骤 5：填写应用描述

- 简短描述（80 字符）
- 详细描述（最多 4000 字符）
- 发行说明

### 步骤 6：定价和可用性

#### 定价模型

选择以下之一：
- **免费** - 基本功能免费
- **免费试用** - 试用后需购买
- **付费** - 直接付费购买
- **应用内购买** - 免费下载，功能需付费（推荐）

对于芝麻放大镜，建议：
```
定价模型：应用内购买
基础版：免费（有额度限制）
增值服务：Token 充值
```

#### 市场

选择发布的国家/地区：
- [x] 中国
- [x] 全球（推荐）

### 步骤 7：隐私和合规

必填项：
- [x] 隐私政策 URL：`https://www.md-yk.com/privacy-policy.html`
- [x] 服务条款 URL：`https://www.md-yk.com/terms-of-service.html`
- [x] 支持 URL：`https://www.md-yk.com/support.html`

合规声明：
- [x] 本应用不收集用户个人身份信息
- [x] 本应用符合 GDPR 要求（如适用）
- [x] 本应用不包含广告
- [x] 本应用不包含恶意代码

### 步骤 8：测试说明

提供给审核团队的测试账号：

```
测试账号：testuser
测试密码：Test1234!

测试步骤：
1. 安装插件到 Word
2. 使用测试账号登录
3. 在文档中输入测试文本
4. 点击"审校选中文本"按钮
5. 查看审校结果

注意事项：
- 需要网络连接
- 服务器：www.md-yk.com:4443
- 支持 Word 2016 及以上版本
```

### 步骤 9：提交审核

1. 检查所有信息
2. 点击"提交以供审核"
3. 等待确认邮件

---

## 7. 应用审核流程

### 审核阶段

#### 第 1 阶段：自动验证（1小时内）

系统会自动检查：
- [x] Manifest 格式正确
- [x] 所有 URL 可访问
- [x] 图标和截图符合规格
- [x] 隐私政策和服务条款存在

#### 第 2 阶段：人工审核（3-5 个工作日）

微软团队会：
- 安装并测试应用
- 检查功能是否正常
- 验证描述是否准确
- 检查是否违反政策

#### 第 3 阶段：合规审核（1-3 个工作日）

检查：
- 隐私合规性
- 安全性
- 内容合规性
- 知识产权

### 可能被拒绝的原因

❌ **常见拒绝原因：**

1. **功能问题**
   - 应用无法正常工作
   - 功能与描述不符
   - 频繁崩溃或错误

2. **Manifest 问题**
   - URL 无法访问
   - HTTPS 证书无效
   - 格式错误

3. **营销材料问题**
   - 截图不清晰
   - 描述有误导性
   - 包含不当内容

4. **合规问题**
   - 缺少隐私政策
   - 违反内容政策
   - 知识产权问题

### 如果被拒绝

1. 收到拒绝通知（邮件）
2. 查看拒绝原因
3. 修复问题
4. 重新提交
5. 等待再次审核

---

## 8. 发布后管理

### 发布成功后

✅ **您的应用将：**
- 在 AppSource 中可搜索
- 用户可以直接安装
- 显示在 Office 加载项商店
- 获得 Microsoft 官方认证徽章

### 应用更新

#### 更新流程：

1. 修改代码和资源
2. 更新 Manifest 版本号
3. 在合作伙伴中心提交更新
4. 提供更新说明
5. 重新审核（1-3 天）
6. 自动推送给用户

#### 版本号规则：

```xml
<Version>1.0.0.0</Version>
<!-- 格式：主版本.次版本.修订.构建 -->

示例：
1.0.0.0 → 首次发布
1.0.1.0 → Bug 修复
1.1.0.0 → 新功能
2.0.0.0 → 重大更新
```

### 监控和分析

在合作伙伴中心可以查看：
- 下载量统计
- 用户评分和评论
- 使用分析
- 崩溃报告

### 用户反馈

响应用户评论：
1. 定期检查评论
2. 及时回复问题
3. 收集改进建议
4. 在更新中修复

---

## 9. 检查清单

### 提交前检查

- [ ] Manifest 已验证无误
- [ ] 所有 URL 使用 HTTPS
- [ ] 图标符合规格（32, 64, 128, 256px）
- [ ] 截图至少 1 张（1366x768）
- [ ] 隐私政策已发布
- [ ] 服务条款已发布
- [ ] 支持页面已发布
- [ ] 测试账号可用
- [ ] 应用在测试环境正常工作
- [ ] 描述准确无误
- [ ] 定价策略明确
- [ ] 已注册合作伙伴账户
- [ ] 已支付注册费用

### 审核期间

- [ ] 保持服务器在线
- [ ] 监控邮件通知
- [ ] 及时响应审核问题
- [ ] 准备补充材料

### 发布后

- [ ] 测试用户安装流程
- [ ] 监控用户反馈
- [ ] 准备更新计划
- [ ] 提供技术支持

---

## 10. 时间线预估

```
总时间：约 3-6 周

第 1 周：准备工作
├─ 1-2 天：注册开发者账户
├─ 2-3 天：准备营销材料
└─ 2-3 天：配置 Manifest 和网页

第 2 周：等待账户验证
├─ DUNS 验证（公司账户）
└─ 身份验证（个人账户）

第 3 周：提交审核
├─ 1 天：填写提交表单
└─ 3-5 天：人工审核

第 4 周：合规审核
└─ 1-3 天：最终审核

第 5-6 周：发布和推广
├─ 发布到商店
├─ 用户开始安装
└─ 收集反馈
```

---

## 11. 费用预算

```
开发者注册：
- 公司账户：$99 USD/年
- 个人账户：$19 USD/年

服务器成本：
- HTTPS 证书：$0-200/年（Let's Encrypt 免费）
- 服务器：已有（www.md-yk.com）
- 域名：已有

营销材料：
- 图标设计：$0-500（可自己设计）
- 视频制作：$0-1000（可选）
- 截图制作：$0（自己制作）

总预算：约 $100-1800 USD
```

---

## 12. 联系支持

### Microsoft 合作伙伴支持

- 支持中心：https://partner.microsoft.com/support
- 邮箱：mpnhelp@microsoft.com
- 文档：https://docs.microsoft.com/partner-center

### AppSource 发布支持

- 发布指南：https://docs.microsoft.com/office/dev/store/
- 政策文档：https://docs.microsoft.com/legal/marketplace/certification-policies
- 开发者论坛：https://techcommunity.microsoft.com/

---

## 13. 下一步行动

### 立即开始：

1. **注册合作伙伴账户**
   - 访问：https://partner.microsoft.com/dashboard
   - 准备公司信息或个人信息
   - 支付注册费用

2. **准备必需网页**
   - 创建 privacy-policy.html
   - 创建 terms-of-service.html
   - 创建 support.html
   - 部署到服务器

3. **准备营销材料**
   - 设计应用图标
   - 制作应用截图
   - 撰写应用描述

4. **配置生产 Manifest**
   - 创建 manifest-appsource.xml
   - 验证所有 URL
   - 测试功能完整性

5. **等待账户审核**
   - 检查邮箱
   - 准备补充文件
   - 完成验证

6. **提交应用**
   - 填写提交表单
   - 上传所有资源
   - 提供测试账号
   - 提交审核

---

**祝您发布顺利！** 🚀

如有任何问题，随时咨询！
