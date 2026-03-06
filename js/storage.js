/**
 * RSS Flow - 存储管理模块
 * 处理 localStorage 中的数据持久化
 */

const Storage = {
    // 存储键名
    KEYS: {
        FEEDS: 'rssflow_feeds',
        READ_ITEMS: 'rssflow_read_items',
        FAV_ITEMS: 'rssflow_fav_items',
        PLAYBACK_PROGRESS: 'rssflow_playback_progress',
        SETTINGS: 'rssflow_settings',
        PLAYLIST: 'rssflow_playlist'
    },

    // 默认设置
    DEFAULT_SETTINGS: {
        theme: 'light',
        fontSize: 'medium',
        autoRead: true,
        showSummary: true,
        sidebarCollapsed: false
    },

    /**
     * 获取订阅源列表
     * @returns {Array} 订阅源数组
     */
    getFeeds() {
        try {
            const data = localStorage.getItem(this.KEYS.FEEDS);
            return data ? JSON.parse(data) : this.getDefaultFeeds();
        } catch (e) {
            console.error('获取订阅源失败:', e);
            return this.getDefaultFeeds();
        }
    },

    /**
     * 保存订阅源列表
     * @param {Array} feeds 订阅源数组
     */
    saveFeeds(feeds) {
        try {
            localStorage.setItem(this.KEYS.FEEDS, JSON.stringify(feeds));
        } catch (e) {
            console.error('保存订阅源失败:', e);
        }
    },

    /**
     * 获取默认订阅源
     * @returns {Array} 默认订阅源
     */
    getDefaultFeeds() {
        // 默认返回空列表，让用户自行添加订阅源
        // 避免使用 rsshub.app 等公共服务，因为它们经常不稳定
        return [];
    },

    /**
     * 添加订阅源
     * @param {Object} feed 订阅源对象
     * @returns {Object} 添加后的订阅源
     */
    addFeed(feed) {
        const feeds = this.getFeeds();
        const newFeed = {
            id: 'feed_' + Date.now(),
            url: feed.url,
            title: feed.title || feed.url,
            category: feed.category || 'blog',
            icon: feed.icon || null,
            description: feed.description || '',
            lastUpdate: null,
            unreadCount: 0,
            createdAt: Date.now()
        };
        feeds.push(newFeed);
        this.saveFeeds(feeds);
        return newFeed;
    },

    /**
     * 删除订阅源
     * @param {string} feedId 订阅源ID
     */
    removeFeed(feedId) {
        const feeds = this.getFeeds().filter(f => f.id !== feedId);
        this.saveFeeds(feeds);
    },

    /**
     * 更新订阅源
     * @param {string} feedId 订阅源ID
     * @param {Object} updates 更新字段
     */
    updateFeed(feedId, updates) {
        const feeds = this.getFeeds();
        const index = feeds.findIndex(f => f.id === feedId);
        if (index !== -1) {
            feeds[index] = { ...feeds[index], ...updates };
            this.saveFeeds(feeds);
        }
    },

    /**
     * 获取已读项目
     * @returns {Set} 已读项目ID集合
     */
    getReadItems() {
        try {
            const data = localStorage.getItem(this.KEYS.READ_ITEMS);
            return data ? new Set(JSON.parse(data)) : new Set();
        } catch (e) {
            return new Set();
        }
    },

    /**
     * 标记项目为已读
     * @param {string} itemId 项目ID
     */
    markAsRead(itemId) {
        const readItems = this.getReadItems();
        readItems.add(itemId);
        localStorage.setItem(this.KEYS.READ_ITEMS, JSON.stringify([...readItems]));
    },

    /**
     * 标记项目为未读
     * @param {string} itemId 项目ID
     */
    markAsUnread(itemId) {
        const readItems = this.getReadItems();
        readItems.delete(itemId);
        localStorage.setItem(this.KEYS.READ_ITEMS, JSON.stringify([...readItems]));
    },

    /**
     * 标记所有项目为已读
     * @param {Array} itemIds 项目ID数组
     */
    markAllAsRead(itemIds) {
        const readItems = this.getReadItems();
        itemIds.forEach(id => readItems.add(id));
        localStorage.setItem(this.KEYS.READ_ITEMS, JSON.stringify([...readItems]));
    },

    /**
     * 检查项目是否已读
     * @param {string} itemId 项目ID
     * @returns {boolean}
     */
    isRead(itemId) {
        return this.getReadItems().has(itemId);
    },

    /**
     * 获取收藏项目
     * @returns {Set} 收藏项目ID集合
     */
    getFavItems() {
        try {
            const data = localStorage.getItem(this.KEYS.FAV_ITEMS);
            return data ? new Set(JSON.parse(data)) : new Set();
        } catch (e) {
            return new Set();
        }
    },

    /**
     * 切换收藏状态
     * @param {string} itemId 项目ID
     * @returns {boolean} 新的收藏状态
     */
    toggleFavorite(itemId) {
        const favItems = this.getFavItems();
        const isFav = favItems.has(itemId);
        if (isFav) {
            favItems.delete(itemId);
        } else {
            favItems.add(itemId);
        }
        localStorage.setItem(this.KEYS.FAV_ITEMS, JSON.stringify([...favItems]));
        return !isFav;
    },

    /**
     * 检查项目是否已收藏
     * @param {string} itemId 项目ID
     * @returns {boolean}
     */
    isFavorite(itemId) {
        return this.getFavItems().has(itemId);
    },

    /**
     * 获取播放进度
     * @param {string} audioUrl 音频URL
     * @returns {number} 播放进度（秒）
     */
    getPlaybackProgress(audioUrl) {
        try {
            const data = localStorage.getItem(this.KEYS.PLAYBACK_PROGRESS);
            const progress = data ? JSON.parse(data) : {};
            return progress[audioUrl] || 0;
        } catch (e) {
            return 0;
        }
    },

    /**
     * 保存播放进度
     * @param {string} audioUrl 音频URL
     * @param {number} progress 播放进度（秒）
     */
    savePlaybackProgress(audioUrl, progress) {
        try {
            const data = localStorage.getItem(this.KEYS.PLAYBACK_PROGRESS);
            const allProgress = data ? JSON.parse(data) : {};
            allProgress[audioUrl] = progress;
            // 限制保存的进度记录数量
            const entries = Object.entries(allProgress);
            if (entries.length > 100) {
                const toKeep = entries.slice(-50);
                const newProgress = Object.fromEntries(toKeep);
                localStorage.setItem(this.KEYS.PLAYBACK_PROGRESS, JSON.stringify(newProgress));
            } else {
                localStorage.setItem(this.KEYS.PLAYBACK_PROGRESS, JSON.stringify(allProgress));
            }
        } catch (e) {
            console.error('保存播放进度失败:', e);
        }
    },

    /**
     * 获取设置
     * @returns {Object} 设置对象
     */
    getSettings() {
        try {
            const data = localStorage.getItem(this.KEYS.SETTINGS);
            return data ? { ...this.DEFAULT_SETTINGS, ...JSON.parse(data) } : this.DEFAULT_SETTINGS;
        } catch (e) {
            return this.DEFAULT_SETTINGS;
        }
    },

    /**
     * 保存设置
     * @param {Object} settings 设置对象
     */
    saveSettings(settings) {
        try {
            const currentSettings = this.getSettings();
            const newSettings = { ...currentSettings, ...settings };
            localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(newSettings));
        } catch (e) {
            console.error('保存设置失败:', e);
        }
    },

    /**
     * 获取播放列表
     * @returns {Array} 播放列表
     */
    getPlaylist() {
        try {
            const data = localStorage.getItem(this.KEYS.PLAYLIST);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            return [];
        }
    },

    /**
     * 保存播放列表
     * @param {Array} playlist 播放列表
     */
    savePlaylist(playlist) {
        try {
            localStorage.setItem(this.KEYS.PLAYLIST, JSON.stringify(playlist));
        } catch (e) {
            console.error('保存播放列表失败:', e);
        }
    },

    /**
     * 导出所有数据
     * @returns {Object} 所有数据
     */
    exportData() {
        return {
            feeds: this.getFeeds(),
            readItems: [...this.getReadItems()],
            favItems: [...this.getFavItems()],
            playbackProgress: JSON.parse(localStorage.getItem(this.KEYS.PLAYBACK_PROGRESS) || '{}'),
            settings: this.getSettings(),
            playlist: this.getPlaylist(),
            exportDate: new Date().toISOString(),
            version: '1.0'
        };
    },

    /**
     * 导入数据
     * @param {Object} data 导入的数据
     * @returns {boolean} 是否成功
     */
    importData(data) {
        try {
            if (data.feeds) {
                this.saveFeeds(data.feeds);
            }
            if (data.readItems) {
                localStorage.setItem(this.KEYS.READ_ITEMS, JSON.stringify(data.readItems));
            }
            if (data.favItems) {
                localStorage.setItem(this.KEYS.FAV_ITEMS, JSON.stringify(data.favItems));
            }
            if (data.playbackProgress) {
                localStorage.setItem(this.KEYS.PLAYBACK_PROGRESS, JSON.stringify(data.playbackProgress));
            }
            if (data.settings) {
                this.saveSettings(data.settings);
            }
            if (data.playlist) {
                this.savePlaylist(data.playlist);
            }
            return true;
        } catch (e) {
            console.error('导入数据失败:', e);
            return false;
        }
    },

    /**
     * 从OPML导入
     * @param {string} opmlContent OPML内容
     * @returns {Array} 解析出的订阅源
     */
    importFromOPML(opmlContent) {
        const feeds = [];
        const parser = new DOMParser();
        const doc = parser.parseFromString(opmlContent, 'text/xml');
        const outlines = doc.querySelectorAll('outline[type="rss"], outline[xmlUrl]');

        outlines.forEach(outline => {
            const url = outline.getAttribute('xmlUrl');
            const title = outline.getAttribute('text') || outline.getAttribute('title') || url;
            const category = outline.getAttribute('category') || 'blog';

            if (url) {
                feeds.push({
                    id: 'feed_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                    url: url,
                    title: title,
                    category: category,
                    icon: null,
                    lastUpdate: null,
                    unreadCount: 0,
                    createdAt: Date.now()
                });
            }
        });

        // 保存导入的订阅源
        if (feeds.length > 0) {
            const existingFeeds = this.getFeeds();
            const newFeeds = [...existingFeeds, ...feeds];
            this.saveFeeds(newFeeds);
        }

        return feeds;
    },

    /**
     * 导出为OPML
     * @returns {string} OPML内容
     */
    exportToOPML() {
        const feeds = this.getFeeds();
        const date = new Date().toUTCString();

        let opml = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
    <head>
        <title>RSS Flow Subscriptions</title>
        <dateCreated>${date}</dateCreated>
        <dateModified>${date}</dateModified>
    </head>
    <body>`;

        // 按分类分组
        const categories = {};
        feeds.forEach(feed => {
            const cat = feed.category || 'blog';
            if (!categories[cat]) {
                categories[cat] = [];
            }
            categories[cat].push(feed);
        });

        Object.entries(categories).forEach(([cat, catFeeds]) => {
            opml += `
        <outline text="${cat}">`;
            catFeeds.forEach(feed => {
                opml += `
            <outline type="rss" text="${this.escapeXml(feed.title)}" xmlUrl="${feed.url}" category="${cat}" />`;
            });
            opml += `
        </outline>`;
        });

        opml += `
    </body>
</opml>`;

        return opml;
    },

    /**
     * XML转义
     * @param {string} str 原始字符串
     * @returns {string} 转义后的字符串
     */
    escapeXml(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    },

    /**
     * 清除所有数据
     */
    clearAll() {
        Object.values(this.KEYS).forEach(key => {
            localStorage.removeItem(key);
        });
    },

    /**
     * 获取存储使用情况
     * @returns {Object} 使用情况统计
     */
    getStorageInfo() {
        let totalSize = 0;
        const info = {};

        Object.values(this.KEYS).forEach(key => {
            const data = localStorage.getItem(key);
            if (data) {
                const size = new Blob([data]).size;
                totalSize += size;
                info[key] = {
                    size: size,
                    sizeFormatted: this.formatBytes(size)
                };
            }
        });

        return {
            totalSize,
            totalSizeFormatted: this.formatBytes(totalSize),
            details: info
        };
    },

    /**
     * 格式化字节大小
     * @param {number} bytes 字节数
     * @returns {string} 格式化后的字符串
     */
    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
};

// 使 Storage 全局可用
window.Storage = Storage;
