/**
 * RSS Flow - RSS解析模块
 * 使用 rss2json API 解析RSS订阅源
 */

const RSSParser = {
    // rss2json API 配置
    API_BASE: 'https://api.rss2json.com/v1/api.json',
    // 免费API密钥（有请求限制），用户可自行替换
    API_KEY: '',

    // 缓存
    cache: new Map(),
    CACHE_DURATION: 5 * 60 * 1000, // 5分钟缓存

    /**
     * 解析RSS订阅源
     * @param {string} url RSS订阅源URL
     * @returns {Promise<Object>} 解析结果
     */
    async parseFeed(url) {
        // 检查缓存
        const cached = this.getFromCache(url);
        if (cached) {
            console.log('[RSSParser] 使用缓存:', url);
            return cached;
        }

        // 标准化URL
        let normalizedUrl = url.trim();
        if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
            normalizedUrl = 'https://' + normalizedUrl;
        }

        try {
            // 方法1: 使用 rss2json API
            return await this.parseWithRss2Json(normalizedUrl);
        } catch (apiError) {
            console.log('[RSSParser] rss2json API 失败，尝试备用方法:', apiError.message);

            // 方法2: 尝试直接解析（某些网站可能允许CORS）
            try {
                return await this.parseDirectly(normalizedUrl);
            } catch (directError) {
                console.error('[RSSParser] 直接解析也失败:', directError.message);
                // 返回原始错误
                throw apiError;
            }
        }
    },

    /**
     * 使用 rss2json API 解析
     * @param {string} url RSS订阅源URL
     * @returns {Promise<Object>} 解析结果
     */
    async parseWithRss2Json(url) {
        // 构建API请求URL
        const apiUrl = this.buildApiUrl(url);
        console.log('[RSSParser] 请求API:', apiUrl);

        const response = await fetch(apiUrl);
        console.log('[RSSParser] 响应状态:', response.status);

        if (!response.ok) {
            throw new Error(`HTTP 错误! 状态码: ${response.status}`);
        }

        const data = await response.json();
        console.log('[RSSParser] API返回数据:', data);

        if (data.status !== 'ok') {
            // 处理特定的错误情况
            let errorMsg = data.message || 'RSS解析失败，请检查订阅地址';
            if (errorMsg.includes('404')) {
                errorMsg = 'RSS地址不存在 (404)，请检查URL是否正确';
            } else if (errorMsg.includes('403')) {
                errorMsg = '访问被拒绝 (403)，该网站可能屏蔽了RSS解析服务';
            } else if (errorMsg.includes('422') || errorMsg.includes('Couldn\'t find RSS')) {
                errorMsg = '无法解析RSS，该地址可能不是有效的RSS源，或需要自建RSSHub';
            } else if (errorMsg.includes('timeout') || errorMsg.includes('ETIMEDOUT')) {
                errorMsg = '请求超时，请检查网络连接或稍后重试';
            }
            throw new Error(errorMsg);
        }

        // 标准化数据
        const normalized = this.normalizeFeed(data, url);

        // 保存到缓存
        this.setCache(url, normalized);

        return normalized;
    },

    /**
     * 直接解析RSS（绕过API）
     * @param {string} url RSS订阅源URL
     * @returns {Promise<Object>} 解析结果
     */
    async parseDirectly(url) {
        console.log('[RSSParser] 尝试直接解析:', url);

        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/rss+xml, application/xml, text/xml, */*'
            }
        });

        if (!response.ok) {
            throw new Error(`直接请求失败: ${response.status}`);
        }

        const xmlText = await response.text();
        return this.parseXML(xmlText, url);
    },

    /**
     * 解析XML RSS
     * @param {string} xmlText XML文本
     * @param {string} originalUrl 原始URL
     * @returns {Object} 解析结果
     */
    parseXML(xmlText, originalUrl) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

        // 检查解析错误
        const parseError = xmlDoc.querySelector('parsererror');
        if (parseError) {
            throw new Error('XML解析错误: ' + parseError.textContent);
        }

        // 判断是RSS还是Atom
        const rssElement = xmlDoc.querySelector('rss');
        const feedElement = xmlDoc.querySelector('feed');

        let feed = {};
        let items = [];

        if (rssElement) {
            // RSS 2.0
            const channel = xmlDoc.querySelector('channel');
            if (channel) {
                feed = {
                    title: channel.querySelector('title')?.textContent || '未命名订阅源',
                    description: channel.querySelector('description')?.textContent || '',
                    link: channel.querySelector('link')?.textContent || originalUrl,
                    image: channel.querySelector('image url')?.textContent || null
                };

                const itemElements = channel.querySelectorAll('item');
                items = Array.from(itemElements).map((item, index) => ({
                    title: item.querySelector('title')?.textContent || '无标题',
                    description: item.querySelector('description')?.textContent || '',
                    content: item.querySelector('content\\:encoded, encoded')?.textContent ||
                             item.querySelector('description')?.textContent || '',
                    link: item.querySelector('link')?.textContent || '',
                    author: item.querySelector('author, creator')?.textContent || '',
                    pubDate: item.querySelector('pubDate')?.textContent || new Date().toISOString(),
                    categories: Array.from(item.querySelectorAll('category')).map(c => c.textContent),
                    guid: item.querySelector('guid')?.textContent || ''
                }));
            }
        } else if (feedElement) {
            // Atom
            feed = {
                title: feedElement.querySelector('title')?.textContent || '未命名订阅源',
                description: feedElement.querySelector('subtitle')?.textContent || '',
                link: feedElement.querySelector('link')?.getAttribute('href') || originalUrl,
                image: feedElement.querySelector('logo')?.textContent || null
            };

            const entryElements = feedElement.querySelectorAll('entry');
            items = Array.from(entryElements).map((entry, index) => ({
                title: entry.querySelector('title')?.textContent || '无标题',
                description: entry.querySelector('summary')?.textContent || '',
                content: entry.querySelector('content')?.textContent || '',
                link: entry.querySelector('link')?.getAttribute('href') || '',
                author: entry.querySelector('author name')?.textContent || '',
                pubDate: entry.querySelector('updated, published')?.textContent || new Date().toISOString(),
                categories: Array.from(entry.querySelectorAll('category')).map(c => c.getAttribute('term')),
                guid: entry.querySelector('id')?.textContent || ''
            }));
        } else {
            throw new Error('无法识别的RSS格式');
        }

        // 标准化数据
        const data = {
            feed: feed,
            items: items.map((item, index) => this.normalizeItem(item, index, originalUrl))
        };

        const normalized = this.normalizeFeed(data, originalUrl);
        this.setCache(originalUrl, normalized);

        return normalized;
    },

    /**
     * 构建API请求URL
     * @param {string} rssUrl RSS订阅源URL
     * @returns {string} API请求URL
     */
    buildApiUrl(rssUrl) {
        // 确保URL是有效的
        let url = rssUrl.trim();
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }

        const params = new URLSearchParams({
            rss_url: url,
            count: '50' // 最多获取50条
        });

        if (this.API_KEY) {
            params.append('api_key', this.API_KEY);
        }

        return `${this.API_BASE}?${params.toString()}`;
    },

    /**
     * 标准化订阅源数据
     * @param {Object} data API返回的数据
     * @param {string} originalUrl 原始URL
     * @returns {Object} 标准化的数据
     */
    normalizeFeed(data, originalUrl) {
        const feed = data.feed || {};
        const items = (data.items || []).map((item, index) => this.normalizeItem(item, index, originalUrl));

        return {
            title: feed.title || '未命名订阅源',
            description: feed.description || '',
            url: feed.url || originalUrl,
            link: feed.link || originalUrl,
            author: feed.author || '',
            image: feed.image || null,
            icon: feed.image || null,
            language: feed.language || 'zh',
            lastBuildDate: feed.lastBuildDate || new Date().toISOString(),
            items: items,
            itemCount: items.length
        };
    },

    /**
     * 标准化文章条目
     * @param {Object} item 原始文章数据
     * @param {number} index 索引
     * @param {string} feedUrl 订阅源URL
     * @returns {Object} 标准化的文章
     */
    normalizeItem(item, index, feedUrl) {
        const id = this.generateItemId(item, index, feedUrl);
        const hasAudio = this.detectAudio(item);

        return {
            id: id,
            title: item.title || '无标题',
            description: this.cleanHtml(item.description || ''),
            content: item.content || item.description || '',
            link: item.link || '',
            author: item.author || '',
            pubDate: this.parseDate(item.pubDate),
            categories: item.categories || [],
            thumbnail: item.thumbnail || this.extractImage(item.description) || null,
            enclosure: item.enclosure || null,
            hasAudio: hasAudio,
            audioUrl: hasAudio ? this.extractAudioUrl(item) : null,
            feedUrl: feedUrl,
            guid: item.guid || item.link || id
        };
    },

    /**
     * 生成文章唯一ID
     * @param {Object} item 文章数据
     * @param {number} index 索引
     * @param {string} feedUrl 订阅源URL
     * @returns {string} 唯一ID
     */
    generateItemId(item, index, feedUrl) {
        // 使用guid或link作为基础，如果都没有则使用组合ID
        const base = item.guid || item.link || `${feedUrl}#${index}`;
        // 简单的hash，限制为32位整数
        let hash = 0;
        for (let i = 0; i < base.length; i++) {
            const char = base.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & 0xFFFFFFFF;
        }
        return `item_${Math.abs(hash).toString(36)}_${index}`;
    },

    /**
     * 检测文章是否包含音频
     * @param {Object} item 文章数据
     * @returns {boolean}
     */
    detectAudio(item) {
        // 检查 enclosure
        if (item.enclosure) {
            if (Array.isArray(item.enclosure)) {
                return item.enclosure.some(e => e.type && e.type.startsWith('audio/'));
            }
            if (item.enclosure.type && item.enclosure.type.startsWith('audio/')) {
                return true;
            }
            if (item.enclosure.link) {
                const ext = item.enclosure.link.split('.').pop().toLowerCase();
                return ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'oga', 'opus'].includes(ext);
            }
        }

        // 检查内容中的音频链接
        const content = (item.content || item.description || '');
        const audioPatterns = [
            /<a[^\u003e]*href="([^"]+\.(mp3|m4a|aac|ogg|wav|oga|opus))"/i,
            /<audio[^\u003e]*src="([^"]+)"/i,
            /(https?:\/\/[^\s"'\u003c]+\.(mp3|m4a|aac|ogg|wav|oga|opus))/i
        ];

        return audioPatterns.some(pattern => pattern.test(content));
    },

    /**
     * 提取音频URL
     * @param {Object} item 文章数据
     * @returns {string|null} 音频URL
     */
    extractAudioUrl(item) {
        // 从 enclosure 提取
        if (item.enclosure) {
            if (Array.isArray(item.enclosure)) {
                const audioEnc = item.enclosure.find(e => {
                    if (e.type && e.type.startsWith('audio/')) return true;
                    if (e.link) {
                        const ext = e.link.split('.').pop().toLowerCase();
                        return ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'oga', 'opus'].includes(ext);
                    }
                    return false;
                });
                if (audioEnc) return audioEnc.link || audioEnc.url;
            } else {
                if (item.enclosure.link) return item.enclosure.link;
                if (item.enclosure.url) return item.enclosure.url;
            }
        }

        // 从内容中提取
        const content = (item.content || item.description || '');

        // 匹配 <audio> 标签
        const audioMatch = content.match(/<audio[^\u003e]*src="([^"]+)"/i);
        if (audioMatch) return audioMatch[1];

        // 匹配音频链接
        const linkMatch = content.match(/<a[^\u003e]*href="([^"]+\.(mp3|m4a|aac|ogg|wav|oga|opus))"/i);
        if (linkMatch) return linkMatch[1];

        // 匹配原始URL
        const urlMatch = content.match(/(https?:\/\/[^\s"'\u003c]+\.(mp3|m4a|aac|ogg|wav|oga|opus))/i);
        if (urlMatch) return urlMatch[1];

        return null;
    },

    /**
     * 从HTML中提取图片URL
     * @param {string} html HTML内容
     * @returns {string|null} 图片URL
     */
    extractImage(html) {
        if (!html) return null;

        const imgMatch = html.match(/<img[^\u003e]*src="([^"]+)"/i);
        return imgMatch ? imgMatch[1] : null;
    },

    /**
     * 清理HTML标签
     * @param {string} html HTML内容
     * @returns {string} 纯文本
     */
    cleanHtml(html) {
        if (!html) return '';

        // 创建临时元素
        const div = document.createElement('div');
        div.innerHTML = html;

        // 移除script和style标签
        const scripts = div.querySelectorAll('script, style, iframe, noscript');
        scripts.forEach(s => s.remove());

        // 获取纯文本
        let text = div.textContent || div.innerText || '';

        // 清理多余空白
        return text.replace(/\s+/g, ' ').trim();
    },

    /**
     * 解析日期
     * @param {string} dateStr 日期字符串
     * @returns {Date} 日期对象
     */
    parseDate(dateStr) {
        if (!dateStr) return new Date();

        try {
            const date = new Date(dateStr);
            return isNaN(date.getTime()) ? new Date() : date;
        } catch (e) {
            return new Date();
        }
    },

    /**
     * 格式化日期为相对时间
     * @param {Date|string} date 日期
     * @returns {string} 相对时间字符串
     */
    formatRelativeTime(date) {
        const now = new Date();
        const then = new Date(date);
        const diffMs = now - then;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffSecs < 60) {
            return '刚刚';
        } else if (diffMins < 60) {
            return `${diffMins}分钟前`;
        } else if (diffHours < 24) {
            return `${diffHours}小时前`;
        } else if (diffDays < 7) {
            return `${diffDays}天前`;
        } else if (diffDays < 30) {
            return `${Math.floor(diffDays / 7)}周前`;
        } else {
            return then.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        }
    },

    /**
     * 格式化日期为完整格式
     * @param {Date|string} date 日期
     * @returns {string} 格式化字符串
     */
    formatDate(date) {
        const d = new Date(date);
        return d.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    },

    /**
     * 从缓存获取
     * @param {string} url URL
     * @returns {Object|null} 缓存的数据
     */
    getFromCache(url) {
        const cached = this.cache.get(url);
        if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
            return cached.data;
        }
        this.cache.delete(url);
        return null;
    },

    /**
     * 设置缓存
     * @param {string} url URL
     * @param {Object} data 数据
     */
    setCache(url, data) {
        this.cache.set(url, {
            data: data,
            timestamp: Date.now()
        });
    },

    /**
     * 清除缓存
     */
    clearCache() {
        this.cache.clear();
    },

    /**
     * 批量解析多个订阅源
     * @param {Array} feeds 订阅源数组
     * @param {Function} onProgress 进度回调
     * @returns {Promise<Array>} 解析结果
     */
    async parseMultipleFeeds(feeds, onProgress) {
        const results = [];
        const errors = [];

        for (let i = 0; i < feeds.length; i++) {
            const feed = feeds[i];
            try {
                const data = await this.parseFeed(feed.url);
                results.push({
                    feed: feed,
                    data: data,
                    success: true
                });
            } catch (error) {
                errors.push({
                    feed: feed,
                    error: error.message,
                    success: false
                });
            }

            if (onProgress) {
                onProgress(i + 1, feeds.length);
            }

            // 添加小延迟避免请求过快
            if (i < feeds.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 200));
            }
        }

        return { results, errors };
    },

    /**
     * 搜索文章
     * @param {Array} articles 文章数组
     * @param {string} keyword 关键词
     * @returns {Array} 匹配的文章
     */
    searchArticles(articles, keyword) {
        if (!keyword || keyword.trim() === '') {
            return articles;
        }

        const lowerKeyword = keyword.toLowerCase();
        return articles.filter(article => {
            return (
                article.title.toLowerCase().includes(lowerKeyword) ||
                article.description.toLowerCase().includes(lowerKeyword) ||
                article.categories.some(cat => cat.toLowerCase().includes(lowerKeyword))
            );
        });
    },

    /**
     * 按日期排序文章
     * @param {Array} articles 文章数组
     * @param {string} order 排序方式 'desc'|'asc'
 * @returns {Array} 排序后的文章
     */
    sortByDate(articles, order = 'desc') {
        return articles.sort((a, b) => {
            const dateA = new Date(a.pubDate);
            const dateB = new Date(b.pubDate);
            return order === 'desc' ? dateB - dateA : dateA - dateB;
        });
    },

    /**
     * 验证RSS URL是否有效
     * @param {string} url URL
     * @returns {Promise<boolean>}
     */
    async validateUrl(url) {
        try {
            const result = await this.parseFeed(url);
            return result && result.items && result.items.length > 0;
        } catch (e) {
            return false;
        }
    }
};

// 使 RSSParser 全局可用
window.RSSParser = RSSParser;
