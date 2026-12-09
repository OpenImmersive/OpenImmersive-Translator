# 隐私政策 / Privacy Policy

**OpenImmersive Translator** — 最后更新 / Last updated: 2026-11-19

## 中文

OpenImmersive Translator 是一款开源、隐私优先的双语网页翻译浏览器扩展。


- 功能统计默认关闭。开启后，OpenImmersive 汇总整页、悬停、划词、输入框和文件翻译次数。每次仅发送功能名称，不含网址、文件名、原文、译文或账户标识。 自选直连引擎直接连接服务提供方，AI 档位经过 OpenImmersive。
- **待翻译文本**：仅发送给你选择的翻译引擎用于获取译文。各引擎对这些文本的处理受其各自隐私政策约束。
- **敏感信息脱敏（可选，默认关闭）**：开启后，扩展在你的浏览器**本地**识别邮箱、电话、银行卡号、身份证号、API Key，先替换为占位符再发给翻译引擎，收到译文后在本地还原。被打码的敏感内容原文不会发往任何翻译服务商，该功能不依赖任何服务器。
- **API Key（BYOK）**：你自行配置的 API Key 仅保存在浏览器本地存储（`storage.local`）中，只用于向对应引擎发起请求，绝不会发送到其他任何地方。
- **设置项**：目标语言、引擎选择等偏好仅保存在浏览器本地。
- **可审计**：全部源代码开源（AGPL-3.0），任何人可以验证以上声明与代码行为一致。

权限说明：

| 权限 | 用途 |
| --- | --- |
| `storage` | 在本地保存你的设置与 API Key |
| `activeTab` / 网站访问权限 | 读取当前页面文本以进行翻译、在页面中插入译文 |

## English

OpenImmersive Translator is an open-source, privacy-first bilingual webpage translation extension.


- Optional usage reporting is off by default. If enabled, OpenImmersive counts full-page, hover, selection, input-field and file translations. Reports contain only the feature name, with no page URL, file name, source text, translation or account identifier. Direct engines contact the provider. OpenImmersive processes its AI tiers.
- **Text to translate** is sent only to your chosen engine to obtain the translation, governed by that engine's own privacy policy.
- **Sensitive-data masking (optional, off by default)**: when enabled, the extension detects emails, phone numbers, card numbers, national ID numbers, and API keys **locally in your browser**, replaces them with placeholders before sending text to the engine, and restores them locally afterwards. Masked originals are never sent to any translation provider; no server is involved.
- **API keys (BYOK)** are stored only in your browser's local storage (`storage.local`), used only to call the corresponding engine, and never sent anywhere else.
- **Preferences** (target language, engine choice) are stored locally.
- **Auditable**: the full source code is open (AGPL-3.0); anyone can verify these claims against the code.

Permissions:

| Permission | Purpose |
| --- | --- |
| `storage` | Save your settings and API keys locally |
| `activeTab` / site access | Read page text for translation and insert translations into the page |

## 联系 / Contact

nolan.byte@outlook.com
