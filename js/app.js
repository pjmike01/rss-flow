/**
 * RSS Flow - 主应用逻辑
 * 管理UI交互、数据流和状态
 */

const App = {
    // 状态
    state: {
        feeds: [],
        articles: [],
        filteredArticles: [],
        currentFilter: 'all',
        currentCategory: null,
        selectedFeed: null,
        searchQuery: '',
        currentArticle: null,
        isLoading: false,
        viewMode: 'list' // list | detail
    },

    // DOM 元素缓存
    elements: {},

    /**
     * 初始化应用
     */
    async init() {
        this.cacheElements();
        this.bindEvents();
        this.loadSettings();

        // 初始化子模块
        Storage.init?.();
        AudioPlayer.init();

        // 加载订阅源
        await this.loadFeeds();

        // 初始渲染
        this.renderFeedsList();
        this.updateBadgeCounts();

        // 检查是否有订阅源，如果没有显示添加对话框
        if (this.state.feeds.length === 0) {
            this.showEmptyState();
        } else {
            await this.refreshAllFeeds();
        }

        console.log('RSS Flow 已初始化');
    },

    /**
     * 缓存DOM元素
     */
    cacheElements() {
        this.elements = {
            // 侧边栏
            sidebar: document.getElementById('sidebar'),
            closeSidebar: document.getElementById('closeSidebar'),
            toggleSidebar: document.getElementById('toggleSidebar'),
            addFeedBtn: document.getElementById('addFeedBtn'),
            feedsList: document.getElementById('feedsList'),
            refreshAllBtn: document.getElementById('refreshAllBtn'),

            // 分类筛选
            categoryNav: document.getElementById('categoryNav'),
            allCount: document.getElementById('allCount'),
            unreadCount: document.getElementById('unreadCount'),
            favCount: document.getElementById('favCount'),

            // 主内容区
            pageTitle: document.getElementById('pageTitle'),
            searchInput: document.getElementById('searchInput'),
            markAllReadBtn: document.getElementById('markAllReadBtn'),
            viewModeBtn: document.getElementById('viewModeBtn'),
            articlesContainer: document.getElementById('articlesContainer'),
            emptyState: document.getElementById('emptyState'),
            articlesList: document.getElementById('articlesList'),
            articleDetail: document.getElementById('articleDetail'),
            articleContent: document.getElementById('articleContent'),

            // 文章详情
            backToList: document.getElementById('backToList'),
            toggleFavBtn: document.getElementById('toggleFavBtn'),
            openExternalBtn: document.getElementById('openExternalBtn'),
            shareBtn: document.getElementById('shareBtn'),

            // 底部工具栏
            settingsBtn: document.getElementById('settingsBtn'),
            importExportBtn: document.getElementById('importExportBtn'),
            aboutBtn: document.getElementById('aboutBtn'),

            // 弹窗
            addFeedModal: document.getElementById('addFeedModal'),
            settingsModal: document.getElementById('settingsModal'),
            importExportModal: document.getElementById('importExportModal'),
            toast: document.getElementById('toast')
        };
    },

    /**
     * 绑定事件
     */
    bindEvents() {
        // 侧边栏控制
        this.elements.toggleSidebar.addEventListener('click', () => this.toggleSidebar());
        this.elements.closeSidebar.addEventListener('click', () => this.closeSidebar());

        // 添加订阅
        this.elements.addFeedBtn.addEventListener('click', () => this.openAddFeedModal());

        // 搜索
        this.elements.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));

        // 筛选按钮
        document.querySelectorAll('.filter-btn[data-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                this.setFilter(filter);
            });
        });

        // 分类筛选
        document.querySelectorAll('.filter-btn[data-category]').forEach(btn => {
            btn.addEventListener('click', () => {
                const category = btn.dataset.category;
                this.setCategory(category);
            });
        });

        // 刷新全部
        this.elements.refreshAllBtn.addEventListener('click', () => this.refreshAllFeeds());

        // 全部标为已读
        this.elements.markAllReadBtn.addEventListener('click', () => this.markAllAsRead());

        // 返回列表
        this.elements.backToList.addEventListener('click', () => this.showListView());

        // 收藏
        this.elements.toggleFavBtn.addEventListener('click', () => this.toggleFavoriteCurrent());

        // 外部打开
        this.elements.openExternalBtn.addEventListener('click', () => this.openExternal());

        // 分享
        this.elements.shareBtn.addEventListener('click', () => this.shareArticle());

        // 底部工具栏
        this.elements.settingsBtn.addEventListener('click', () => this.openSettingsModal());
        this.elements.importExportBtn.addEventListener('click', () => this.openImportExportModal());
        this.elements.aboutBtn.addEventListener('click', () => this.showAbout());

        // 添加订阅弹窗
        document.getElementById('closeModal').addEventListener('click', () => this.closeAddFeedModal());
        document.getElementById('cancelAdd').addEventListener('click', () => this.closeAddFeedModal());
        document.getElementById('confirmAdd').addEventListener('click', () => this.confirmAddFeed());

        // 推荐订阅
        document.querySelectorAll('.preset-item').forEach(item => {
            item.addEventListener('click', () => {
                document.getElementById('feedUrl').value = item.dataset.url;
                document.getElementById('feedCategory').value = item.dataset.category;
            });
        });

        // 设置弹窗
        document.getElementById('closeSettings').addEventListener('click', () => this.closeSettingsModal());
        document.getElementById('clearData').addEventListener('click', () => this.clearAllData());

        // 设置项
        document.getElementById('themeSelect').addEventListener('change', (e) => this.setTheme(e.target.value));
        document.getElementById('fontSizeSelect').addEventListener('change', (e) => this.setFontSize(e.target.value));
        document.getElementById('autoRead').addEventListener('change', (e) => this.setAutoRead(e.target.checked));
        document.getElementById('showSummary').addEventListener('change', (e) => this.setShowSummary(e.target.checked));

        // 导入/导出弹窗
        document.getElementById('closeImportExport').addEventListener('click', () => this.closeImportExportModal());

        // 标签页切换
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                this.switchTab(tab);
            });
        });

        // 导出
        document.getElementById('exportData').addEventListener('click', () => this.exportData());

        // 导入
        document.getElementById('importFile').addEventListener('change', (e) => this.importFile(e));

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
                if (this.state.viewMode === 'detail') {
                    this.showListView();
                }
            }
        });
    },

    /**
     * 加载设置
     */
    loadSettings() {
        const settings = Storage.getSettings();
        this.setTheme(settings.theme, false);
        this.setFontSize(settings.fontSize, false);

        // 设置表单值
        document.getElementById('themeSelect').value = settings.theme;
        document.getElementById('fontSizeSelect').value = settings.fontSize;
        document.getElementById('autoRead').checked = settings.autoRead;
        document.getElementById('showSummary').checked = settings.showSummary;
    },

    /**
     * 加载订阅源
     */
    async loadFeeds() {
        this.state.feeds = Storage.getFeeds();
    },

    /**
     * 刷新所有订阅源
     */
    async refreshAllFeeds() {
        if (this.state.isLoading) return;

        this.state.isLoading = true;
        this.showToast('正在刷新订阅源...', 'info');

        const allArticles = [];

        for (const feed of this.state.feeds) {
            try {
                const data = await RSSParser.parseFeed(feed.url);

                // 更新订阅源信息
                feed.title = data.title;
                feed.description = data.description;
                feed.icon = data.image;
                feed.lastUpdate = Date.now();

                // 处理文章
                data.items.forEach(item => {
                    item.feedId = feed.id;
                    item.feedTitle = feed.title;
                    item.feedIcon = feed.icon;
                    item.feedCategory = feed.category;
                });

                allArticles.push(...data.items);

                // 更新未读数
                const unreadCount = data.items.filter(item => !Storage.isRead(item.id)).length;
                feed.unreadCount = unreadCount;

            } catch (error) {
                console.error(`刷新订阅源失败: ${feed.url}`, error);
            }
        }

        // 保存更新后的订阅源
        Storage.saveFeeds(this.state.feeds);

        // 按日期排序
        this.state.articles = RSSParser.sortByDate(allArticles, 'desc');
        this.applyFilter();

        this.state.isLoading = false;
        this.renderFeedsList();
        this.renderArticles();
        this.updateBadgeCounts();

        this.showToast('刷新完成', 'success');
    },

    /**
     * 渲染订阅源列表
     */
    renderFeedsList() {
        this.elements.feedsList.innerHTML = this.state.feeds.map(feed => `
            <div class="feed-item ${this.state.selectedFeed?.id === feed.id ? 'active' : ''}" data-id="${feed.id}">
                <div class="feed-icon">
                    ${feed.icon ? `<img src="${feed.icon}" alt="">` : feed.title.charAt(0).toUpperCase()}
                </div>
                <span class="feed-name">${feed.title}</span>
                ${feed.unreadCount > 0 ? `<span class="feed-unread">${feed.unreadCount}</span>` : ''}
                <div class="feed-actions">
                    <button class="refresh-feed" title="刷新">
                        <i data-lucide="refresh-cw" width="14"></i>
                    </button>
                    <button class="delete-feed" title="删除">
                        <i data-lucide="trash-2" width="14"></i>
                    </button>
                </div>
            </div>
        `).join('');

        // 绑定事件
        this.elements.feedsList.querySelectorAll('.feed-item').forEach(item => {
            const feedId = item.dataset.id;
            const feed = this.state.feeds.find(f => f.id === feedId);

            item.addEventListener('click', (e) => {
                if (!e.target.closest('.feed-actions')) {
                    this.selectFeed(feed);
                }
            });

            const refreshBtn = item.querySelector('.refresh-feed');
            if (refreshBtn) {
                refreshBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.refreshFeed(feed);
                });
            }

            const deleteBtn = item.querySelector('.delete-feed');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteFeed(feed);
                });
            }
        });

        lucide.createIcons();
    },

    /**
     * 渲染文章列表
     */
    renderArticles() {
        const articles = this.state.filteredArticles;

        if (articles.length === 0) {
            this.elements.emptyState.style.display = 'flex';
            this.elements.articlesList.style.display = 'none';
            return;
        }

        this.elements.emptyState.style.display = 'none';
        this.elements.articlesList.style.display = 'flex';

        const showSummary = Storage.getSettings().showSummary;

        this.elements.articlesList.innerHTML = articles.map(article => {
            const isRead = Storage.isRead(article.id);
            const isFav = Storage.isFavorite(article.id);

            return `
                <div class="article-card ${isRead ? 'read' : 'unread'} ${article.hasAudio ? 'podcast' : ''}" data-id="${article.id}">
                    <div class="article-thumbnail">
                        ${article.thumbnail
                            ? `<img src="${article.thumbnail}" alt="">`
                            : `<i data-lucide="${article.hasAudio ? 'headphones' : 'file-text'}" class="thumbnail-icon"></i>`
                        }
                    </div>
                    <div class="article-content-preview">
                        <div class="article-header">
                            <span class="article-source">
                                ${article.feedIcon ? `<img src="${article.feedIcon}" alt="">` : ''}
                                ${article.feedTitle}
                            </span>
                            <span class="article-date">${RSSParser.formatRelativeTime(article.pubDate)}</span>
                        </div>
                        <h3 class="article-title">${article.title}</h3>
                        ${showSummary ? `<p class="article-summary">${article.description.substring(0, 150)}...</p>` : ''}
                        <div class="article-actions-row">
                            <button class="toggle-read ${isRead ? 'active' : ''}" title="${isRead ? '标为未读' : '标为已读'}">
                                <i data-lucide="${isRead ? 'mail-open' : 'mail'}" width="14"></i>
                                <span>${isRead ? '已读' : '未读'}</span>
                            </button>
                            <button class="toggle-fav ${isFav ? 'active' : ''}" title="${isFav ? '取消收藏' : '收藏'}">
                                <i data-lucide="star" width="14"></i>
                                <span>${isFav ? '已收藏' : '收藏'}</span>
                            </button>
                            ${article.hasAudio ? `
                                <button class="play-audio" title="播放">
                                    <i data-lucide="play-circle" width="14"></i>
                                    <span>播放音频</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // 绑定事件
        this.elements.articlesList.querySelectorAll('.article-card').forEach(card => {
            const articleId = card.dataset.id;
            const article = articles.find(a => a.id === articleId);

            // 点击打开文章
            card.addEventListener('click', (e) => {
                if (!e.target.closest('.article-actions-row')) {
                    this.openArticle(article);
                }
            });

            // 已读/未读
            card.querySelector('.toggle-read')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleRead(article);
            });

            // 收藏
            card.querySelector('.toggle-fav')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleFavorite(article);
            });

            // 播放音频
            card.querySelector('.play-audio')?.addEventListener('click', (e) => {
                e.stopPropagation();
                this.playAudio(article);
            });
        });

        lucide.createIcons();
    },

    /**
     * 应用筛选
     */
    applyFilter() {
        let articles = [...this.state.articles];

        // 搜索筛选
        if (this.state.searchQuery) {
            articles = RSSParser.searchArticles(articles, this.state.searchQuery);
        }

        // 分类筛选
        if (this.state.currentCategory) {
            articles = articles.filter(a => a.feedCategory === this.state.currentCategory);
        }

        // 订阅源筛选
        if (this.state.selectedFeed) {
            articles = articles.filter(a => a.feedId === this.state.selectedFeed.id);
        }

        // 状态筛选
        switch (this.state.currentFilter) {
            case 'unread':
                articles = articles.filter(a => !Storage.isRead(a.id));
                break;
            case 'favorite':
                articles = articles.filter(a => Storage.isFavorite(a.id));
                break;
        }

        this.state.filteredArticles = articles;
        this.renderArticles();
    },

    /**
     * 设置筛选条件
     * @param {string} filter 筛选条件
     */
    setFilter(filter) {
        this.state.currentFilter = filter;
        this.state.selectedFeed = null;
        this.state.currentCategory = null; // 重置分类筛选

        // 更新按钮状态
        document.querySelectorAll('.filter-btn[data-filter]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });

        // 重置分类按钮状态
        document.querySelectorAll('.filter-btn[data-category]').forEach(btn => {
            btn.classList.remove('active');
        });

        // 更新标题
        const titles = {
            all: '全部文章',
            unread: '未读文章',
            favorite: '收藏文章'
        };
        this.elements.pageTitle.textContent = titles[filter];

        this.applyFilter();
    },

    /**
     * 设置分类
     * @param {string} category 分类
     */
    setCategory(category) {
        // 重置其他筛选条件
        this.state.currentFilter = 'all';
        this.state.selectedFeed = null;

        if (this.state.currentCategory === category) {
            this.state.currentCategory = null;
            this.elements.pageTitle.textContent = '全部文章';
        } else {
            this.state.currentCategory = category;
            const titles = {
                blog: '博客',
                podcast: '播客',
                social: '社交媒体'
            };
            this.elements.pageTitle.textContent = titles[category];
        }

        // 更新分类按钮状态
        document.querySelectorAll('.filter-btn[data-category]').forEach(btn => {
            btn.classList.toggle('active',
                this.state.currentCategory && btn.dataset.category === category);
        });

        // 重置筛选按钮状态（全部设为active，其他设为inactive）
        document.querySelectorAll('.filter-btn[data-filter]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === 'all');
        });

        this.applyFilter();
    },

    /**
     * 选择订阅源
     * @param {Object} feed 订阅源
     */
    selectFeed(feed) {
        this.state.selectedFeed = feed;
        this.state.currentFilter = 'all';
        this.state.currentCategory = null;

        // 更新按钮状态
        document.querySelectorAll('.filter-btn[data-filter], .filter-btn[data-category]').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector('.filter-btn[data-filter="all"]')?.classList.add('active');

        // 更新标题
        this.elements.pageTitle.textContent = feed.title;

        this.renderFeedsList();
        this.applyFilter();
        this.closeSidebar();
    },

    /**
     * 处理搜索
     * @param {string} query 搜索关键词
     */
    handleSearch(query) {
        this.state.searchQuery = query.trim();
        this.applyFilter();
    },

    /**
     * 打开文章
     * @param {Object} article 文章
     */
    openArticle(article) {
        this.state.currentArticle = article;
        this.state.viewMode = 'detail';

        // 自动标记已读
        if (Storage.getSettings().autoRead) {
            this.markAsRead(article);
        }

        // 渲染文章内容
        this.renderArticleDetail(article);

        // 显示详情视图
        this.elements.articlesContainer.style.display = 'none';
        this.elements.articleDetail.style.display = 'block';

        // 更新收藏按钮状态
        this.updateFavButton();
    },

    /**
     * 渲染文章详情
     * @param {Object} article 文章
     */
    renderArticleDetail(article) {
        this.elements.articleContent.innerHTML = `
            <h1>${article.title}</h1>
            <div class="meta">
                <span>${article.feedTitle}</span>
                <span>·</span>
                <span>${RSSParser.formatDate(article.pubDate)}</span>
                ${article.author ? `<span>·</span><span>${article.author}</span>` : ''}
            </div>
            ${article.hasAudio ? `
                <button class="btn-play-audio" id="playArticleAudio">
                    <i data-lucide="play-circle"></i>
                    <span>播放音频</span>
                </button>
            ` : ''}
            <div class="article-content-body">
                ${article.content}
            </div>
        `;

        // 绑定播放按钮
        document.getElementById('playArticleAudio')?.addEventListener('click', () => {
            this.playAudio(article);
        });

        lucide.createIcons();
    },

    /**
     * 显示列表视图
     */
    showListView() {
        this.state.viewMode = 'list';
        this.state.currentArticle = null;

        this.elements.articlesContainer.style.display = 'block';
        this.elements.articleDetail.style.display = 'none';
    },

    /**
     * 播放音频
     * @param {Object} article 文章
     */
    playAudio(article) {
        if (!article.audioUrl) {
            this.showToast('音频链接不可用', 'error');
            return;
        }

        AudioPlayer.load({
            title: article.title,
            audioUrl: article.audioUrl,
            thumbnail: article.thumbnail,
            feedTitle: article.feedTitle
        });
    },

    /**
     * 标记为已读
     * @param {Object} article 文章
     */
    markAsRead(article) {
        if (!Storage.isRead(article.id)) {
            Storage.markAsRead(article.id);
            this.updateBadgeCounts();

            // 更新UI
            const card = this.elements.articlesList.querySelector(`[data-id="${article.id}"]`);
            if (card) {
                card.classList.remove('unread');
                card.classList.add('read');
                const btn = card.querySelector('.toggle-read');
                if (btn) {
                    btn.classList.add('active');
                    btn.innerHTML = '<i data-lucide="mail-open" width="14"></i><span>已读</span>';
                    lucide.createIcons();
                }
            }

            // 更新订阅源未读数
            const feed = this.state.feeds.find(f => f.id === article.feedId);
            if (feed && feed.unreadCount > 0) {
                feed.unreadCount--;
                this.renderFeedsList();
            }
        }
    },

    /**
     * 标记为未读
     * @param {Object} article 文章
     */
    markAsUnread(article) {
        Storage.markAsUnread(article.id);
        this.updateBadgeCounts();

        // 更新UI
        const card = this.elements.articlesList.querySelector(`[data-id="${article.id}"]`);
        if (card) {
            card.classList.remove('read');
            card.classList.add('unread');
            const btn = card.querySelector('.toggle-read');
            if (btn) {
                btn.classList.remove('active');
                btn.innerHTML = '<i data-lucide="mail" width="14"></i><span>未读</span>';
                lucide.createIcons();
            }
        }

        // 更新订阅源未读数
        const feed = this.state.feeds.find(f => f.id === article.feedId);
        if (feed) {
            feed.unreadCount++;
            this.renderFeedsList();
        }
    },

    /**
     * 切换已读状态
     * @param {Object} article 文章
     */
    toggleRead(article) {
        if (Storage.isRead(article.id)) {
            this.markAsUnread(article);
        } else {
            this.markAsRead(article);
        }
    },

    /**
     * 全部标为已读
     */
    markAllAsRead() {
        const articleIds = this.state.filteredArticles.map(a => a.id);
        Storage.markAllAsRead(articleIds);

        this.state.feeds.forEach(feed => {
            feed.unreadCount = 0;
        });
        Storage.saveFeeds(this.state.feeds);

        this.renderArticles();
        this.renderFeedsList();
        this.updateBadgeCounts();

        this.showToast('已全部标记为已读', 'success');
    },

    /**
     * 切换收藏
     * @param {Object} article 文章
     */
    toggleFavorite(article) {
        const isFav = Storage.toggleFavorite(article.id);

        // 更新UI
        const card = this.elements.articlesList.querySelector(`[data-id="${article.id}"]`);
        if (card) {
            const btn = card.querySelector('.toggle-fav');
            if (btn) {
                btn.classList.toggle('active', isFav);
                btn.innerHTML = `<i data-lucide="star" width="14"></i><span>${isFav ? '已收藏' : '收藏'}</span>`;
                lucide.createIcons();
            }
        }

        this.updateBadgeCounts();

        // 如果在收藏视图，刷新列表
        if (this.state.currentFilter === 'favorite') {
            this.applyFilter();
        }
    },

    /**
     * 切换当前文章收藏
     */
    toggleFavoriteCurrent() {
        if (this.state.currentArticle) {
            this.toggleFavorite(this.state.currentArticle);
            this.updateFavButton();
        }
    },

    /**
     * 更新收藏按钮状态
     */
    updateFavButton() {
        if (this.state.currentArticle) {
            const isFav = Storage.isFavorite(this.state.currentArticle.id);
            this.elements.toggleFavBtn.classList.toggle('active', isFav);
        }
    },

    /**
     * 刷新单个订阅源
     * @param {Object} feed 订阅源
     */
    async refreshFeed(feed) {
        try {
            const data = await RSSParser.parseFeed(feed.url);

            feed.title = data.title;
            feed.description = data.description;
            feed.icon = data.image;
            feed.lastUpdate = Date.now();

            // 更新文章
            data.items.forEach(item => {
                item.feedId = feed.id;
                item.feedTitle = feed.title;
                item.feedIcon = feed.icon;
                item.feedCategory = feed.category;

                // 检查是否已存在
                const existingIndex = this.state.articles.findIndex(a => a.id === item.id);
                if (existingIndex === -1) {
                    this.state.articles.push(item);
                }
            });

            // 更新未读数
            const unreadCount = data.items.filter(item => !Storage.isRead(item.id)).length;
            feed.unreadCount = unreadCount;

            Storage.saveFeeds(this.state.feeds);

            // 重新排序
            this.state.articles = RSSParser.sortByDate(this.state.articles, 'desc');
            this.applyFilter();
            this.renderFeedsList();
            this.updateBadgeCounts();

            this.showToast(`"${feed.title}" 刷新成功`, 'success');
        } catch (error) {
            this.showToast(`"${feed.title}" 刷新失败`, 'error');
        }
    },

    /**
     * 删除订阅源
     * @param {Object} feed 订阅源
     */
    deleteFeed(feed) {
        if (confirm(`确定要删除订阅源 "${feed.title}" 吗？`)) {
            Storage.removeFeed(feed.id);

            // 移除相关文章
            this.state.articles = this.state.articles.filter(a => a.feedId !== feed.id);

            // 更新状态
            this.state.feeds = Storage.getFeeds();
            if (this.state.selectedFeed?.id === feed.id) {
                this.state.selectedFeed = null;
                this.elements.pageTitle.textContent = '全部文章';
            }

            this.applyFilter();
            this.renderFeedsList();
            this.updateBadgeCounts();

            this.showToast('订阅源已删除', 'success');
        }
    },

    /**
     * 打开添加订阅弹窗
     */
    openAddFeedModal() {
        this.elements.addFeedModal.style.display = 'flex';
        document.getElementById('feedUrl').focus();
    },

    /**
     * 关闭添加订阅弹窗
     */
    closeAddFeedModal() {
        this.elements.addFeedModal.style.display = 'none';
        document.getElementById('feedUrl').value = '';
        document.getElementById('feedName').value = '';
    },

    /**
     * 确认添加订阅
     */
    async confirmAddFeed() {
        const url = document.getElementById('feedUrl').value.trim();
        const category = document.getElementById('feedCategory').value;
        const customName = document.getElementById('feedName').value.trim();

        if (!url) {
            this.showToast('请输入RSS地址', 'warning');
            return;
        }

        // 检查是否已存在
        if (this.state.feeds.some(f => f.url === url)) {
            this.showToast('该订阅源已存在', 'warning');
            return;
        }

        const confirmBtn = document.getElementById('confirmAdd');
        const spinner = confirmBtn.querySelector('.spin');
        const btnText = confirmBtn.querySelector('span');

        spinner.style.display = 'inline-block';
        btnText.textContent = '添加中...';
        confirmBtn.disabled = true;

        try {
            // 解析订阅源
            const data = await RSSParser.parseFeed(url);

            // 检查数据有效性
            if (!data || !data.title) {
                throw new Error('无法解析订阅源，返回数据无效');
            }

            // 添加订阅源
            const newFeed = Storage.addFeed({
                url: url,
                title: customName || data.title,
                category: category,
                description: data.description,
                icon: data.image
            });

            // 添加文章（如果有）
            if (data.items && Array.isArray(data.items)) {
                data.items.forEach(item => {
                    item.feedId = newFeed.id;
                    item.feedTitle = newFeed.title;
                    item.feedIcon = newFeed.icon;
                    item.feedCategory = newFeed.category;
                    this.state.articles.push(item);
                });
            }

            // 更新状态
            this.state.feeds = Storage.getFeeds();
            this.state.articles = RSSParser.sortByDate(this.state.articles, 'desc');

            this.applyFilter();
            this.renderFeedsList();
            this.renderArticles();
            this.updateBadgeCounts();

            this.closeAddFeedModal();
            this.showToast('订阅源添加成功', 'success');

        } catch (error) {
            console.error('添加订阅源失败:', error);
            this.showToast('添加失败: ' + (error.message || '请检查RSS地址'), 'error');
        } finally {
            spinner.style.display = 'none';
            btnText.textContent = '添加';
            confirmBtn.disabled = false;
        }
    },

    /**
     * 打开设置弹窗
     */
    openSettingsModal() {
        this.elements.settingsModal.style.display = 'flex';
    },

    /**
     * 关闭设置弹窗
     */
    closeSettingsModal() {
        this.elements.settingsModal.style.display = 'none';
    },

    /**
     * 设置主题
     * @param {string} theme 主题
     * @param {boolean} save 是否保存
     */
    setTheme(theme, save = true) {
        if (theme === 'auto') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
        } else {
            document.documentElement.setAttribute('data-theme', theme);
        }

        if (save) {
            Storage.saveSettings({ theme });
        }
    },

    /**
     * 设置字体大小
     * @param {string} size 大小
     * @param {boolean} save 是否保存
     */
    setFontSize(size, save = true) {
        const sizes = {
            small: '14px',
            medium: '16px',
            large: '18px'
        };
        document.documentElement.style.fontSize = sizes[size];

        if (save) {
            Storage.saveSettings({ fontSize: size });
        }
    },

    /**
     * 设置自动已读
     * @param {boolean} enabled 是否启用
     */
    setAutoRead(enabled) {
        Storage.saveSettings({ autoRead: enabled });
    },

    /**
     * 设置显示摘要
     * @param {boolean} enabled 是否启用
     */
    setShowSummary(enabled) {
        Storage.saveSettings({ showSummary: enabled });
        this.renderArticles();
    },

    /**
     * 清除所有数据
     */
    clearAllData() {
        if (confirm('确定要清除所有数据吗？此操作不可恢复。')) {
            Storage.clearAll();
            this.state.feeds = [];
            this.state.articles = [];
            this.state.filteredArticles = [];

            this.renderFeedsList();
            this.renderArticles();
            this.updateBadgeCounts();
            this.showEmptyState();

            this.closeSettingsModal();
            this.showToast('所有数据已清除', 'success');
        }
    },

    /**
     * 打开导入/导出弹窗
     */
    openImportExportModal() {
        this.elements.importExportModal.style.display = 'flex';
    },

    /**
     * 关闭导入/导出弹窗
     */
    closeImportExportModal() {
        this.elements.importExportModal.style.display = 'none';
    },

    /**
     * 切换标签页
     * @param {string} tab 标签页
     */
    switchTab(tab) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === tab + 'Tab');
        });
    },

    /**
     * 导出数据
     */
    exportData() {
        const data = Storage.exportData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `rss-flow-backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('数据已导出', 'success');
    },

    /**
     * 导入文件
     * @param {Event} e 事件
     */
    async importFile(e) {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            let success = false;

            if (file.name.endsWith('.opml') || file.name.endsWith('.xml')) {
                // 导入OPML
                const feeds = Storage.importFromOPML(text);
                if (feeds.length > 0) {
                    this.showToast(`成功导入 ${feeds.length} 个订阅源`, 'success');
                    success = true;
                }
            } else {
                // 导入JSON
                const data = JSON.parse(text);
                if (Storage.importData(data)) {
                    this.showToast('数据导入成功', 'success');
                    success = true;
                }
            }

            if (success) {
                // 重新加载
                this.state.feeds = Storage.getFeeds();
                this.renderFeedsList();
                this.updateBadgeCounts();
                this.refreshAllFeeds();
                this.closeImportExportModal();
            } else {
                this.showToast('导入失败，文件格式错误', 'error');
            }
        } catch (error) {
            console.error('导入失败:', error);
            this.showToast('导入失败: ' + error.message, 'error');
        }

        // 清空文件输入
        e.target.value = '';
    },

    /**
     * 更新徽章计数
     */
    updateBadgeCounts() {
        const allCount = this.state.articles.length;
        const unreadCount = this.state.articles.filter(a => !Storage.isRead(a.id)).length;
        const favCount = Storage.getFavItems().size;

        this.elements.allCount.textContent = allCount;
        this.elements.unreadCount.textContent = unreadCount;
        this.elements.favCount.textContent = favCount;
    },

    /**
     * 侧边栏控制
     */
    toggleSidebar() {
        this.elements.sidebar.classList.toggle('open');
    },

    closeSidebar() {
        this.elements.sidebar.classList.remove('open');
    },

    /**
     * 显示空状态
     */
    showEmptyState() {
        this.elements.emptyState.style.display = 'flex';
        this.elements.articlesList.style.display = 'none';
    },

    /**
     * 关闭所有弹窗
     */
    closeAllModals() {
        this.closeAddFeedModal();
        this.closeSettingsModal();
        this.closeImportExportModal();
    },

    /**
     * 显示提示
     * @param {string} message 消息
     * @param {string} type 类型
     */
    showToast(message, type = 'info') {
        const toast = this.elements.toast;
        const icon = toast.querySelector('.toast-icon');
        const msg = toast.querySelector('.toast-message');

        // 设置图标
        const icons = {
            success: 'check-circle',
            error: 'x-circle',
            warning: 'alert-triangle',
            info: 'info'
        };
        icon.setAttribute('data-lucide', icons[type] || 'info');

        // 设置消息
        msg.textContent = message;

        // 设置样式
        toast.className = `toast ${type}`;
        toast.style.display = 'flex';

        lucide.createIcons();

        // 自动隐藏
        clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => {
            toast.style.display = 'none';
        }, 3000);
    },

    /**
     * 在外部浏览器打开
     */
    openExternal() {
        if (this.state.currentArticle?.link) {
            window.open(this.state.currentArticle.link, '_blank');
        }
    },

    /**
     * 分享文章
     */
    shareArticle() {
        if (!this.state.currentArticle) return;

        if (navigator.share) {
            navigator.share({
                title: this.state.currentArticle.title,
                url: this.state.currentArticle.link
            });
        } else {
            // 复制链接
            navigator.clipboard.writeText(this.state.currentArticle.link).then(() => {
                this.showToast('链接已复制到剪贴板', 'success');
            });
        }
    },

    /**
     * 显示关于
     */
    showAbout() {
        alert('RSS Flow v1.0\n\n一个优雅的RSS阅读器，支持博客、播客和社交媒体订阅。\n\n使用 rss2json API 解析RSS。');
    }
};

// 全局showToast函数供其他模块使用
window.showToast = (message, type) => {
    if (App.showToast) {
        App.showToast(message, type);
    }
};

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
