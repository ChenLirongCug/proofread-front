# AppSource 提交清单

## ✅ 已完成项目

### 1. 技术准备
- [x] **manifest-appsource.xml** - AppSource 专用清单文件已创建
- [x] **隐私政策页面** - https://www.md-yk.com:4443/privacy-policy.html
- [x] **服务条款页面** - https://www.md-yk.com:4443/terms-of-service.html
- [x] **技术支持页面** - https://www.md-yk.com:4443/support.html
- [x] **应用图标** - 已上传 16x16, 32x32, 64x64, 80x80, 128x128 图标
- [x] **生产环境部署** - https://www.md-yk.com:4443

### 2. Manifest 配置要点

#### 关键字段说明
```xml
<!-- 应用唯一标识符（不要修改） -->
<Id>51d7e134-fb87-40e4-ab87-504a1b58d010</Id>

<!-- 版本号（每次更新递增） -->
<Version>1.0.0.0</Version>

<!-- 发布者名称（必须与合作伙伴账户一致） -->
<ProviderName>北京木铎书态信息服务有限责任公司</ProviderName>

<!-- 详细描述（AppSource 会展示，最多 4000 字符） -->
<Description>芝麻放大镜是一款基于人工智能技术的智能中文文本审校工具...</Description>

<!-- 支持链接（必需） -->
<SupportUrl>https://www.md-yk.com:4443/support.html</SupportUrl>
```

#### 图标要求
- ✅ 16x16 像素（PNG，透明背景）
- ✅ 32x32 像素（PNG，透明背景）
- ✅ 64x64 像素（PNG，透明背景，用于 IconUrl）
- ✅ 80x80 像素（PNG，透明背景）
- ✅ 128x128 像素（PNG，透明背景，用于 HighResolutionIconUrl）

## ⚠️ 待完成项目

### 3. 营销材料准备

#### 应用截图（必需）
- [ ] **主截图**：1366x768 像素（PNG 或 JPG）
  - 展示应用的主要功能界面
  - 建议：显示审校功能正在工作的界面
  
- [ ] **附加截图**：至少 1 张，最多 5 张（1366x768）
  - 登录界面
  - 审校结果展示
  - 充值/Token 管理界面
  - 用户设置界面

#### 应用商店图标（必需）
- [ ] **256x256 像素**：PNG 格式，透明背景
  - 用于 AppSource 商店页面展示
  - 设计清晰，易于识别

#### 宣传视频（可选，但强烈推荐）
- [ ] **YouTube 视频链接**
  - 时长：30-90 秒
  - 内容：演示如何使用芝麻放大镜审校文档
  - 语言：中文配音或字幕

### 4. 文本内容准备

#### 应用商店详情（中文）
- [ ] **简短描述**（80 字符以内）
  ```
  智能中文文本审校助手，基于 AI 技术提供专业的语法、拼写、标点检查
  ```

- [ ] **完整描述**（最多 4000 字符）
  ```
  【产品简介】
  芝麻放大镜是一款专为 Microsoft Word 设计的智能中文文本审校工具，
  基于先进的人工智能技术，为您提供专业的文本审校服务。

  【核心功能】
  ✓ 智能语法检查：自动识别并纠正语法错误
  ✓ 拼写纠正：发现拼写错误和错别字
  ✓ 标点符号优化：规范标点符号使用
  ✓ 表达方式改进：提供更专业的表达建议
  ✓ 全文/选中审校：支持灵活的审校范围

  【使用场景】
  • 公文写作：提升公文的规范性和专业性
  • 学术论文：确保论文语言的准确性
  • 商务文档：优化商务文档的表达
  • 日常写作：改善日常文档质量

  【产品优势】
  • 基于 AI 技术，审校准确率高
  • 界面简洁，操作便捷
  • 与 Word 深度集成，无缝工作流
  • 实时审校，即时反馈

  【使用方法】
  1. 在 Word 中安装芝麻放大镜
  2. 注册并登录账户
  3. 选中需要审校的文本
  4. 点击"审校"按钮
  5. 查看并应用修改建议

  【技术支持】
  如有任何问题，请访问：https://www.md-yk.com:4443/support.html
  ```

- [ ] **功能列表**（要点形式，每项不超过 100 字符）
  ```
  • 智能语法检查和纠正
  • 拼写错误识别
  • 标点符号规范化
  • 表达方式优化建议
  • 支持全文和选中文本审校
  • Token 计费，按需使用
  • 账户管理和充值功能
  ```

#### 应用商店详情（英文，可选但推荐）
- [ ] **Short Description** (80 characters)
  ```
  AI-powered Chinese text proofreading assistant for Microsoft Word
  ```

- [ ] **Full Description**
  ```
  Sesame Magnifier is an intelligent Chinese text proofreading tool 
  designed for Microsoft Word, powered by advanced AI technology.
  
  Key Features:
  • Grammar checking and correction
  • Spelling error detection
  • Punctuation optimization
  • Expression improvement suggestions
  • Full document or selection proofreading
  • Token-based pricing
  
  Perfect for academic papers, business documents, official documents, 
  and daily writing tasks.
  ```

### 5. 合规性文档

#### 必需链接（已完成 ✅）
- ✅ **隐私政策**：https://www.md-yk.com:4443/privacy-policy.html
- ✅ **服务条款**：https://www.md-yk.com:4443/terms-of-service.html
- ✅ **技术支持**：https://www.md-yk.com:4443/support.html

#### 测试账户信息（提交时提供给 Microsoft）
- [ ] **测试用户名**：____________
- [ ] **测试密码**：____________
- [ ] **测试说明文档**：
  ```
  测试账户使用说明：
  1. 使用提供的测试账户登录
  2. 测试账户已预充值 10000 Token
  3. 测试步骤：
     a. 在 Word 中选中一段中文文本
     b. 点击"芝麻放大镜"按钮打开任务窗格
     c. 点击"审校选中文本"
     d. 查看审校结果
  4. 如遇问题，请联系：support@md-yk.com
  ```

### 6. Microsoft 合作伙伴中心设置

#### 账户注册
- [ ] 注册 Microsoft 合作伙伴账户
  - 网址：https://partner.microsoft.com/dashboard
  - 类型：个人 $19/年 或 公司 $99/年
  - 建议：使用公司账户，更专业

#### 应用提交信息
- [ ] **应用名称**：芝麻放大镜
- [ ] **应用类型**：Office Add-in
- [ ] **支持的 Office 应用**：Word
- [ ] **支持的平台**：Windows, Mac, Web
- [ ] **定价模式**：免费（应用免费，内购 Token）
- [ ] **类别**：生产力工具 / 编辑器

#### 本地化设置
- [ ] **默认语言**：中文（简体）
- [ ] **附加语言**：英语（可选）

### 7. 测试清单

#### 功能测试
- [ ] 安装流程测试
- [ ] 登录/注册功能
- [ ] 选中文本审校
- [ ] 全文审校
- [ ] Token 充值（测试模式）
- [ ] 审校结果展示
- [ ] 错误处理

#### 兼容性测试
- [ ] Word 2016（Windows）
- [ ] Word 2019（Windows）
- [ ] Word 2021（Windows）
- [ ] Microsoft 365（Windows）
- [ ] Word for Mac
- [ ] Word Online

#### 安全性测试
- [ ] HTTPS 连接
- [ ] 数据加密
- [ ] 隐私政策合规
- [ ] 权限最小化

## 📋 提交流程

### 步骤 1：完成所有待办事项
- [ ] 完成上述所有 [ ] 标记的项目

### 步骤 2：验证 Manifest
```bash
# 使用 Office Add-ins Validator 验证
npm install -g office-addin-manifest
office-addin-manifest validate manifest-appsource.xml
```

### 步骤 3：准备提交包
- [ ] 将 `manifest-appsource.xml` 重命名为 `manifest.xml`
- [ ] 确保所有链接可访问
- [ ] 准备所有截图和图标
- [ ] 准备测试账户信息

### 步骤 4：在合作伙伴中心提交
1. 登录 https://partner.microsoft.com/dashboard
2. 选择"Office Store" → "Overview"
3. 点击"Create a new submission"
4. 上传 manifest.xml
5. 填写应用信息
6. 上传截图和图标
7. 填写描述和功能列表
8. 提供测试账户
9. 提交审核

### 步骤 5：等待审核
- 初次审核：3-5 个工作日
- 如有问题，Microsoft 会通过邮件反馈
- 修改后重新提交

### 步骤 6：发布上线
- 审核通过后，选择发布日期
- 应用将出现在 AppSource 和 Office 应用商店
- 用户可直接从 Word 中搜索并安装

## 📞 需要帮助？

**技术支持：**
- 邮箱：support@md-yk.com
- 微信：15001168567

**Microsoft 支持：**
- Office Add-in 文档：https://learn.microsoft.com/office/dev/add-ins/
- 合作伙伴支持：https://partner.microsoft.com/support

## 🎯 预计时间线

- **准备阶段**：2-3 天（完成截图、视频、文案）
- **提交审核**：1 天
- **Microsoft 审核**：3-5 个工作日
- **修改和重审**：1-3 个工作日（如需要）
- **发布上线**：1 天

**总计：约 7-14 天**

---

**下一步行动：**
1. 准备应用截图（最重要）
2. 注册 Microsoft 合作伙伴账户
3. 创建测试账户
4. 准备完整的应用描述文案
