# Daub 2027

一张可以直接玩的新年目标宾果纸。打开 [本地首页](http://127.0.0.1:4871/)，可以点格子盖章、拉右侧印章笔摇号，或者点 Play my 2027 看一次随机模拟。推荐在主题菜单选 Indie Hacker，再试锁格、混合主题、连成一行和分享。

## 本地运行

用 Node.js 22.23 或更高的 22.x 版本和 pnpm 10。首次在本项目目录执行 `pnpm install --frozen-lockfile`，之后只需执行下面的命令。

```sh
pnpm dev
```

服务在 127.0.0.1 的 4871 端口。启动会生成静态文件，向本地 D1 应用尚未执行的迁移并启动 Wrangler。默认不需要任何密钥。更改前端或文案后重新运行 `pnpm build`，新增静态文件后重启开发进程以刷新资源清单。开发时用 `127.0.0.1` 打开，避免和 `localhost` 的 Cookie、存储及 OAuth 回调混用。

构建时用 TypeScript 模板生成完整 HTML。Worker 接收所有请求，动态处理分享页、登录、同步、支付和爬虫上报。PDF、字体嵌入库和图像处理按需加载。浏览器用 Canvas 画纸张与油墨，PDF 另嵌字形和可选中的英文文字。少数字体子集未覆盖的字符随该行绘入底图，保证设备能显示的非拉丁文本也能保留。使用 Titan One、Shrikhand、DM Sans 和 Kalam 的本地拉丁字形子集，许可证随构建复制。

### 验收命令

| 命令 | 验收内容 |
| --- | --- |
| `pnpm build` | 输出 11 份 HTML、6 张页面图、8 张纸墨邀请图（均为 1200×630）、10 张主题小卡、图标、字体、JS、CSS 和搜索发现文件到 dist |
| `pnpm typecheck` | 浏览器、Worker、构建脚本及测试的严格类型检查 |
| `pnpm test` | 卡片、模拟、排版、隔离的 Miniflare D1、本地 OIDC、两种签名及退款、PVUV 请求等 |
| `pnpm test:browser` | 调本机 4990 截图服务。桌面和手机模拟器使用独立浏览器上下文，验证样例墨点、连线、模拟、分享调用、登录、同步、付款待确认与解锁、七种导出和两张结果图 |
| `pnpm seo:check` | 针对 dist 逐页检查。打印词频、元数据、H1、H2、FAQ、结构化数据、图标、图片、链接和索引状态。按构建内容哈希复用 Lighthouse 报告 |
| `pnpm seo:check --lighthouse` | 先启动 pnpm dev 和本机截图服务。强制重测 8 个可索引页面的移动 Lighthouse，无法实测或低于阈值时失败 |
| `pnpm seo:check --static` | 不依赖截图服务的静态检查，适合普通 CI |

先运行 build 再检查 SEO。默认命令在无匹配缓存且 4871 和 4990 都可用时也会跑 Lighthouse。外部环境没有截图服务时会明确标出缺测。首页验收要求为 1200–1600 词、主词完整匹配 16–26 次且三词频率第一、6–8 个 FAQ。首页移动性能门槛为 95，其他可收录页为 90。其他页面按各自意图组织正文。词数脚本按 HTML 文本节点分词，浏览器 innerText 包含部分无障碍文本，结果可能略有差异。

浏览器用例需要 brief 提供的本机截图服务，测试中的 OIDC 服务和托管收银台替身只在 tests 下运行，使用 127.0.0.1:4873 和隔离数据库。`pnpm test` 与 `pnpm test:browser` 请依次运行，以免争用该端口。测试不会修改 4871 上的常规预览或请求正式收银台。截图和下载在 `.shots/`，本地数据在 `.wrangler/`，缓存和日志在 `.pnpm-store/` 与 `.cache/`。这些目录、密钥文件和构建产物均已忽略。

## 配置与密钥

本地可复制 `.dev.vars.example` 为 `.dev.vars`，只填写要验证的项目。空配置会如实关闭相应入口。生产中用 Cloudflare 的 Worker 变量与 Secrets，或在已创建的 Worker 上用 `pnpm exec wrangler secret put 变量名` 从终端输入。密钥不要写进源码、命令行参数或 wrangler.jsonc。

| 变量 | 从哪里获取 | 用途 |
| --- | --- | --- |
| GOOGLE_CLIENT_ID | [Google Cloud 控制台](https://console.cloud.google.com/apis/credentials) 的 Web application OAuth 客户端 | 与回调地址配套 |
| GOOGLE_CLIENT_SECRET | 同一 Google 客户端的 Client secret | 服务端授权码换取令牌 |
| PAYMENT_PROVIDER | 自行选择 stripe 或 creem，默认 stripe | 选择创建收银台的适配器 |
| STRIPE_SECRET_KEY | [Stripe API keys](https://dashboard.stripe.com/apikeys) 中相应环境的 Secret key | 创建一次性 Checkout Session |
| STRIPE_WEBHOOK_SECRET | Stripe Workbench 中该回调端点的 Signing secret | 对原始请求验签 |
| CREEM_API_KEY | [Creem](https://www.creem.io/) 店铺的 Developers / API Keys | 创建 Checkout，creem_test_ 前缀走测试端点 |
| CREEM_PRODUCT_ID | Creem Products 中创建的 USD 4.99 一次性产品的 ID | 服务端选品和核对回调 |
| CREEM_WEBHOOK_SECRET | Creem Developers / Webhooks 中该回调端点的 Signing secret | 原始请求 HMAC 验签 |
| PVUV_SITE_ID | [PVUV](https://www.pvuv.ai/) 后台的站点 ID | 有值才注入统计脚本并启用 purchase 上报 |
| PVUV_INGEST_TOKEN | PVUV 的 API tokens，选择 Crawler sync 用途 | 仅服务端发送爬虫记录，和站点 ID 配套 |
| CLOUDFLARE_ACCOUNT_ID | Cloudflare Dashboard 对应账户的 Account ID | 部署机或 CI 的环境变量 |
| CLOUDFLARE_API_TOKEN | Cloudflare API Tokens 中可管理该 Worker、D1 及所需域名路由的令牌 | 仅供部署机使用，开发和测试不需要 |

生产登录采用 [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) 授权码流程，包含 S256 PKCE、一次性 state、nonce、JWT 签名、受众及过期校验。D1 中的授权记录有效 10 分钟，会话有效 30 天。Cookie 带 HttpOnly、Secure 和 SameSite=Lax。回调路径是 `/api/auth/callback`。

### 支付

价格只在 `worker/price.ts` 配置。更改价格后同步更新 Creem 后台的固定价格产品。只有已登录用户可以进入收银台。购买结果保存在 D1，成功页 `/account?checkout=complete` 每 1.8 秒查询一次，最多 12 次。跳转参数不能开通权益。付费分享与导出请求都会重新读取服务端权益。

- [Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create) 用 payment 模式。将 [Webhook](https://docs.stripe.com/webhooks) 端点设为 `/api/webhooks/stripe`，选择 checkout.session.completed、checkout.session.async_payment_succeeded、charge.refunded、refund.created、refund.updated。生产用与正式密钥同一环境的签名密钥。
- [Creem Checkout](https://docs.creem.io/api-reference/endpoint/create-checkout) 使用一次性商品。将 [Webhook](https://docs.creem.io/code/webhooks) 端点设为 `/api/webhooks/creem`，接收 checkout.completed 和 refund.created。
- 同一支付机构的事件号、支付号、内部订单分别去重。退款先到时保存撤销标记，旧支付通知无法恢复。为避免不一致，任何已成功的正额退款都撤销对应笔权益，包括部分退款。其他独立有效购买不受影响。切换收款方时保留旧回调的密钥以处理退款。

### 统计

按 [PVUV 的 Worker 接入说明](https://api.pvuv.ai/docs/crawler-sync.md) 使用 waitUntil 异步发送。记录符合条件的 GET、HEAD 页面请求，不带查询串。上报失败不改变页面响应。浏览器记录 card_roll、square_daub、square_edit、bingo、play_year、share_create、call_made、export、checkout_start。purchase 仅在服务端首次发放权益时上报。测试会在本地截获请求，真实统计后台的接收、去重及归因需要配置后再验证。

## 部署到 Cloudflare Pages

线上预览用 Pages 项目 `2027-bingo-card` 和同名 D1，配置在 `scripts/pages.jsonc`。先用 `pnpm exec wrangler login` 登录，再执行：

```
SITE_URL=https://2027-bingo-card.pages.dev pnpm run deploy:pages
```

脚本在临时目录里打包，依次执行类型检查、构建、远程迁移和部署，最后把本地预览恢复成 127.0.0.1。`pages.dev` 地址会带 noindex，正式域名不受影响。买到域名后在 Pages 项目的 Custom domains 里绑定，把 SITE_URL 换成正式网址重新部署。密钥用 `pnpm exec wrangler pages secret put 变量名 --project-name 2027-bingo-card` 写入，写完要重新部署一次才生效。

## 改用 Cloudflare Workers 上线

1. 在 `src/config.ts` 一处改 SITE_URL 的默认值为最终 HTTPS 源，不带末尾斜杠。站名 SITE_NAME 也在这里。canonical、sitemap、OG、分享网址、OAuth 和付款返回地址随构建更新。Google 控制台添加完整 HTTPS 回调 URL，支付后台登记上面列出的完整 HTTPS Webhook URL。
2. 在目标 Cloudflare 账户准备 D1。可用 `pnpm exec wrangler d1 create daub-2027`，将返回的 database_id 填入 `wrangler.jsonc` 的 DB 绑定，替换本地开发用的全零值。如改数据库名也同步调整 database_name。保留 assets 的 run_worker_first，确保静态 HTML 请求也进入 Worker。
3. 确认已备份现有生产库。使用部署机环境中的 Cloudflare 凭证执行 `pnpm run deploy`。脚本会构建、类型检查、SEO 检查、应用远程迁移并部署 Worker 与 Static Assets。首次部署可保持第三方功能关闭。
4. 在 Cloudflare Workers 的 Domains & Routes 将域名绑定为 Custom Domain，配置上述生产变量和 Secrets，保存并重新发布对应版本。先用各服务的测试环境核对授权、签名和退款，再启用正式收款。核对域名、robots、sitemap、移动 Lighthouse 和 PVUV 后台的实际收数。

部署命令会写入远程环境，不能用它来做本地验证。

## 产品和实现决定

- 首屏的三个演示墨点标为 SAMPLE INK，首次真实打卡时移除。它们不计入完成数，不进入分享、模拟或导出。5×5、3×3 可改中心，4×4 没有免费格。改变尺寸时保留原卡并新建副本。
- 真实连线和 Play my 2027 结局分别生成 1080×1350 的 PNG。屏幕与保存共用一张画布。Share 优先调用系统文件分享，设备不支持时尝试复制图片，复制受限时提供下载。带照片的结果图也会包含照片。
- 全年模拟在副本上随机排列目标，按第一条线的位置分配月份，留出 12 月的后续印章。十二个月每月 0.8 秒，第一次连线额外庆祝约 2.25 秒。票根显示第一次连线的月份、实际模拟盖章数和随结果变化的文案。模拟不改动原卡，也不计入真实连线事件。
- 首页主题墙和示例卡沿用当前尺寸。点击时保留锁格，优先放入小卡上的八个目标。如果原卡已有打卡、照片或未锁定的自写目标，切换时会另存新卡。十个主题分别搭配桌面色与免费纸墨，混搭沿用第一个选入的主题配色。Indie Hacker 排在第二，旧卡仍按原编号读取。
- 主题选择、换题和单格替换都在本地执行。锁定的格子不换。灵感页加目标时优先锁住已有同名格，否则写入第一个未锁定、未完成且没有照片的格子。My cards 允许多个独立版本。云同步按版本检查冲突，发生并发修改时会保留本地副本。
- 短链接按纸墨选择八张信封预览图之一，图中不放个人目标。手机创建链接后会尝试调用系统分享，用户也可再按 Share。Copy link 在剪贴板被禁用时会选中网址供手动复制。分享创建的是当时的快照，后续改字不会改变朋友看到的内容。匿名管理令牌只存于本机，D1 保存其摘要。删除链接会级联删除相关 Call it 记录。匿名创建后若清掉本机数据，管理权无法找回。登录后创建的分享也可用账号管理。
- 同一来源每小时最多创建 600 个分享、提交 1200 次 Call it。上限按会场多人共用一个出口 IP 设定。每个分享最多 100 人，名字最多 28 个字符，同一名字一次。标题上限 36，单格 60。来宾只能选三个不同的未完成目标。来宾页和账户页均为 noindex。
- 照片在设备上居中裁成 600×600，单张最多 20 MB，保存到 IndexedDB。云端和邀请链接只接收文字与进度，导出文件会带照片。移动端可用时调用系统分享，设备不支持文件分享则下载。
- 导出面板按当前卡片绘制七张缩略图，点预览可以放大，合订本可逐页查看。免费导出包括 1080×1350、1080×1920 PNG 和 A4、Letter PDF。Print Shop 另有 4 组纸墨、1290×2796 壁纸、18×24 英寸海报、移除署名和最多 30 张不同布局的 Letter 合订 PDF。目标重复过多时只生成可区分的排布，并在预览中显示实际张数。
