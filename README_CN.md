# CLW GROUP 海外网站｜产品数据库管理版

本版本将原来写在网页代码中的产品资料改为服务器端产品库。管理员在后台维护产品、分类、图片和参数后，网站产品中心、首页新品区及车型详情页自动从产品库读取，不需要逐页修改 HTML。

## 1. 本地运行

需要 Node.js 18 或更高版本。

1. 将整个 `CLW_Group_Overseas_Website_Pro` 文件夹解压到电脑。
2. 首次可双击“启动网站.bat”，它会复制 `.env.example` 并打开配置文件；也可手动复制 `.env.example` 并命名为 `.env`。
3. 按下文设置管理员及 QQ 邮箱 SMTP 参数。
4. 在项目根目录打开终端，执行：

```bash
npm install
npm start
```

5. 网站首页：`http://localhost:3000`
6. 产品资料管理后台：`http://localhost:3000/admin`

请勿直接双击 `public/index.html`。本版本通过 Node.js 后端 API 读取产品库，必须先启动服务器再访问。

## 2. 首次管理员设置

打开 `.env`，设置以下字段：

```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=替换成独立且强度足够的密码
ADMIN_TOKEN_SECRET=替换成至少64字符的随机密钥
```

请不要使用示例密码上线，也不要把 `.env` 发给他人或上传到公开代码仓库。后台登录后会签发 8 小时有效的管理令牌。请在正式公网环境启用 HTTPS。

## 3. 产品后台怎么用

进入 `/admin`，用管理员账号登录：

- 左侧选择已有产品，可以修改产品名称、介绍、用途、分类、排序、SEO 和发布状态。
- 点击“新增产品”，填写英文 slug、英文和中文名称、选择分类并保存。
- 韩文、日文内容可以同步录入；没有填写时前台会回退显示英文。
- 图片支持 JPG、PNG、WebP，单张最大 5MB。上传后自动保存到 `public/uploads/`。
- 技术参数每行一项，格式为：`中文参数名 | English label | 参数值`。
- “已发布”会展示在前台；“草稿”及“已归档”不会对外显示。
- “首页新品推荐”会将该车型加入首页新品区域。
- 点击左侧分类标签可以修改分类名称或 slug。修改 slug 时，系统会同步更新该分类下产品的分类关联。
- “导出产品库备份”可下载 JSON 备份；“导入产品库”可恢复或批量替换产品与分类。导入前服务器会自动备份旧数据。

## 4. 产品库文件位置

- `data/products.json`：车型、四国语言名称和介绍、分类、图片、参数、SEO、发布状态。
- `data/categories.json`：产品分类及四国语言分类名称。
- `data/inquiries.jsonl`：在线询盘记录（每行一条 JSON）。
- `data/backups/`：每次修改产品库时自动保留滚动备份（每个数据文件最多保留40份）。
- `data/*-backup-*.json`：批量导入前生成的产品库备份。
- `public/uploads/`：后台上传的产品图片。

本版本使用 JSON 文件作为轻量产品数据库，适合当前网站规模和单台 Node.js 服务部署，不需要安装 MySQL。数据库写入采用临时文件后原子替换，并保留滚动备份。正式上线仍建议定期将 `data/` 和 `public/uploads/` 备份到独立存储。未来如有多管理员并发编辑、数万级产品、复杂库存/订单，可迁移到 PostgreSQL/MySQL。

## 5. QQ 邮箱 SMTP

```env
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=315041480@qq.com
SMTP_PASS=QQ邮箱SMTP授权码
MAIL_FROM=315041480@qq.com
INQUIRY_TO=315041480@qq.com
```

`SMTP_PASS` 必须填写 QQ 邮箱设置中生成的 SMTP 授权码，不是 QQ 登录密码。配置完成后需要发起一次真实测试询盘，检查易松邮箱是否收到邮件。若服务器不能连出 QQ 邮箱 SMTP 端口，需联系服务器提供商放通出站连接或改用邮件服务商。

## 6. 国家识别、域名和搜索引擎

- 国家识别优先使用 Cloudflare `CF-IPCountry` 请求头；没有该请求头时使用 IP 国家查询备用服务。IP 识别只得到国家/地区级结果，不会得到访客精确地址。`localhost` 下无法验证真实国家识别。
- 设置 `BASE_URL=https://你的正式域名` 后，在 DNS 和 HTTPS 生效的环境中生成动态 `/sitemap.xml`。
- 产品详情路由为 `/product/<slug>`，保存并发布后即可访问。
- 原有 `/products/<slug>/` 页面会重定向到数据库驱动的详情页面。
- 将正式域名的 `https://你的域名/sitemap.xml` 提交至 Google Search Console。

## 7. 备份和部署注意事项

上线前必须更改管理密码与令牌密钥、配置 SMTP、绑定域名、启用 HTTPS，并测试产品新增/修改/上下架、图片上传、语言切换和询盘发送。不要将 `.env` 提交或公开分享。产品参数应以公司确认的真实车型资料为准；种子数据库中没有参数的车型会显示“请联系获取”，不会自动编造参数。

## 8. 关于第三方程力产品中心数据

本项目目前以既有网站项目中已整理的 15 款车型资料作为初始数据。后台支持手动维护和 JSON 批量导入/导出；它不会未经授权自动抓取第三方网站全部产品。需要从源产品中心追加车型时，可根据获得授权的产品资料，在后台新增或通过 JSON 导入。

## 9. GitHub Pages 静态兼容说明

仓库根目录同时保留了一份可直接由 GitHub Pages 托管的静态站点：

- 首页：`index.html`
- 产品中心静态数据：`api/products/`、`api/categories/`、`api/products/<slug>/`
- 产品详情页：`product/<slug>/`
- 静态资源：`css/`、`js/`、`assets/`

Node.js 运行时仍会优先使用 `server.js` 的动态 API，后台管理和在线询盘只在启动 Node 服务时可用。在 GitHub Pages 上，产品列表和产品详情可正常浏览；询盘表单会自动降级为邮件联系方式。静态数据是从 `data/products.json` 与 `data/categories.json` 生成的快照，后台修改产品后需要重新生成并提交快照。

