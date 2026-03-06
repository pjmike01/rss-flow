/**
 * RSS Flow - 音频播放器模块
 * 基于 Howler.js 的播客播放器
 */

const AudioPlayer = {
    // Howl 实例
    sound: null,

    // 当前播放的音频信息
    currentTrack: null,

    // 播放列表
    playlist: [],
    currentIndex: -1,

    // 播放状态
    isPlaying: false,
    isReady: false,

    // 播放速度
    playbackRate: 1.0,

    // 音量
    volume: 0.8,
    isMuted: false,

    // UI 元素
    elements: {},

    // 进度更新定时器
    progressInterval: null,

    /**
     * 初始化播放器
     */
    init() {
        this.cacheElements();
        this.bindEvents();
        this.loadPlaylist();
        this.updateUI();

        // 从存储恢复音量设置
        const settings = Storage.getSettings();
        this.volume = settings.volume || 0.8;
        this.playbackRate = settings.playbackRate || 1.0;
    },

    /**
     * 缓存DOM元素
     */
    cacheElements() {
        this.elements = {
            playerBar: document.getElementById('playerBar'),
            playerCover: document.getElementById('playerCover'),
            playerTitle: document.getElementById('playerTitle'),
            playerSource: document.getElementById('playerSource'),
            playBtn: document.getElementById('playerPlay'),
            prevBtn: document.getElementById('playerPrev'),
            nextBtn: document.getElementById('playerNext'),
            progressBar: document.getElementById('progressBar'),
            progressFill: document.getElementById('progressFill'),
            progressHandle: document.getElementById('progressHandle'),
            currentTime: document.getElementById('currentTime'),
            totalTime: document.getElementById('totalTime'),
            speedBtn: document.getElementById('playerSpeed'),
            muteBtn: document.getElementById('playerMute'),
            volumeSlider: document.getElementById('volumeSlider'),
            volumeFill: document.getElementById('volumeFill'),
            closeBtn: document.getElementById('playerClose')
        };
    },

    /**
     * 绑定事件
     */
    bindEvents() {
        // 播放/暂停
        this.elements.playBtn.addEventListener('click', () => this.togglePlay());

        // 上一首/下一首
        this.elements.prevBtn.addEventListener('click', () => this.prev());
        this.elements.nextBtn.addEventListener('click', () => this.next());

        // 进度条控制
        this.elements.progressBar.addEventListener('click', (e) => this.seek(e));

        // 速度控制
        this.elements.speedBtn.addEventListener('click', () => this.toggleSpeed());

        // 静音控制
        this.elements.muteBtn.addEventListener('click', () => this.toggleMute());

        // 音量控制
        this.elements.volumeSlider.addEventListener('click', (e) => this.setVolumeFromEvent(e));

        // 关闭播放器
        this.elements.closeBtn.addEventListener('click', () => this.close());

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && e.target.tagName !== 'INPUT') {
                e.preventDefault();
                this.togglePlay();
            }
        });
    },

    /**
     * 加载播放列表
     */
    loadPlaylist() {
        this.playlist = Storage.getPlaylist();
    },

    /**
     * 保存播放列表
     */
    savePlaylist() {
        Storage.savePlaylist(this.playlist);
    },

    /**
     * 加载并播放音频
     * @param {Object} track 音频信息
     * @param {boolean} autoPlay 是否自动播放
     */
    load(track, autoPlay = true) {
        // 如果正在播放同一首，则暂停/继续
        if (this.currentTrack && this.currentTrack.audioUrl === track.audioUrl) {
            if (autoPlay) this.togglePlay();
            return;
        }

        // 停止当前播放
        this.stop();

        this.currentTrack = track;

        // 添加到播放列表（如果不存在）
        const existingIndex = this.playlist.findIndex(t => t.audioUrl === track.audioUrl);
        if (existingIndex === -1) {
            this.playlist.push(track);
            this.currentIndex = this.playlist.length - 1;
        } else {
            this.currentIndex = existingIndex;
        }
        this.savePlaylist();

        // 显示播放器
        this.show();

        // 创建 Howl 实例
        this.sound = new Howl({
            src: [track.audioUrl],
            html5: true, // 强制使用 HTML5 Audio，支持流媒体
            volume: this.volume,
            rate: this.playbackRate,
            onload: () => {
                this.isReady = true;
                this.updateDuration();

                // 恢复播放进度
                const savedProgress = Storage.getPlaybackProgress(track.audioUrl);
                if (savedProgress > 0) {
                    this.sound.seek(savedProgress);
                }
            },
            onplay: () => {
                this.isPlaying = true;
                this.updatePlayButton();
                this.startProgressUpdate();
            },
            onpause: () => {
                this.isPlaying = false;
                this.updatePlayButton();
                this.stopProgressUpdate();
                this.saveProgress();
            },
            onend: () => {
                this.isPlaying = false;
                this.updatePlayButton();
                this.stopProgressUpdate();
                // 自动播放下一首
                this.next();
            },
            onloaderror: (id, err) => {
                console.error('音频加载失败:', err);
                this.showToast('音频加载失败', 'error');
            },
            onplayerror: (id, err) => {
                console.error('音频播放失败:', err);
                this.sound.once('unlock', () => {
                    this.sound.play();
                });
            }
        });

        if (autoPlay) {
            this.play();
        }

        this.updateUI();
    },

    /**
     * 播放
     */
    play() {
        if (this.sound) {
            this.sound.play();
        }
    },

    /**
     * 暂停
     */
    pause() {
        if (this.sound) {
            this.sound.pause();
        }
    },

    /**
     * 停止
     */
    stop() {
        this.stopProgressUpdate();
        if (this.sound) {
            this.saveProgress();
            this.sound.stop();
            this.sound.unload();
            this.sound = null;
        }
        this.isPlaying = false;
        this.isReady = false;
    },

    /**
     * 切换播放/暂停
     */
    togglePlay() {
        if (!this.sound) return;

        if (this.isPlaying) {
            this.pause();
        } else {
            this.play();
        }
    },

    /**
     * 上一首
     */
    prev() {
        if (this.playlist.length === 0) return;

        let newIndex = this.currentIndex - 1;
        if (newIndex < 0) {
            newIndex = this.playlist.length - 1;
        }

        this.load(this.playlist[newIndex]);
    },

    /**
     * 下一首
     */
    next() {
        if (this.playlist.length === 0) return;

        let newIndex = this.currentIndex + 1;
        if (newIndex >= this.playlist.length) {
            newIndex = 0;
        }

        this.load(this.playlist[newIndex]);
    },

    /**
     * 跳转到指定时间
     * @param {Event} e 点击事件
     */
    seek(e) {
        if (!this.sound || !this.isReady) return;

        const rect = this.elements.progressBar.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        const duration = this.sound.duration();
        const seekTime = duration * percent;

        this.sound.seek(seekTime);
        this.updateProgress();
        this.saveProgress();
    },

    /**
     * 切换播放速度
     */
    toggleSpeed() {
        const speeds = [0.5, 0.8, 1.0, 1.2, 1.5, 2.0];
        const currentIndex = speeds.indexOf(this.playbackRate);
        const nextIndex = (currentIndex + 1) % speeds.length;
        this.playbackRate = speeds[nextIndex];

        if (this.sound) {
            this.sound.rate(this.playbackRate);
        }

        this.elements.speedBtn.textContent = this.playbackRate + 'x';

        // 保存设置
        Storage.saveSettings({ playbackRate: this.playbackRate });
    },

    /**
     * 切换静音
     */
    toggleMute() {
        this.isMuted = !this.isMuted;

        if (this.sound) {
            this.sound.mute(this.isMuted);
        }

        this.updateMuteButton();
    },

    /**
     * 从事件设置音量
     * @param {Event} e 点击事件
     */
    setVolumeFromEvent(e) {
        const rect = this.elements.volumeSlider.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        this.setVolume(percent);
    },

    /**
     * 设置音量
     * @param {number} volume 音量 (0-1)
     */
    setVolume(volume) {
        this.volume = Math.max(0, Math.min(1, volume));

        if (this.sound) {
            this.sound.volume(this.volume);
        }

        this.updateVolumeUI();

        // 保存设置
        Storage.saveSettings({ volume: this.volume });
    },

    /**
     * 更新UI
     */
    updateUI() {
        if (!this.currentTrack) {
            this.elements.playerTitle.textContent = '未播放';
            this.elements.playerSource.textContent = '-';
            return;
        }

        this.elements.playerTitle.textContent = this.currentTrack.title;
        this.elements.playerSource.textContent = this.currentTrack.feedTitle || '播客';

        // 更新封面
        if (this.currentTrack.thumbnail) {
            this.elements.playerCover.innerHTML = `<img src="${this.currentTrack.thumbnail}" alt="cover">`;
        } else {
            this.elements.playerCover.innerHTML = '<i data-lucide="podcast"></i>';
            lucide.createIcons();
        }

        this.updatePlayButton();
        this.updateMuteButton();
        this.updateVolumeUI();
        this.elements.speedBtn.textContent = this.playbackRate + 'x';
    },

    /**
     * 更新播放按钮
     */
    updatePlayButton() {
        const icon = this.isPlaying ? 'pause' : 'play';
        this.elements.playBtn.innerHTML = `<i data-lucide="${icon}"></i>`;
        lucide.createIcons();
    },

    /**
     * 更新静音按钮
     */
    updateMuteButton() {
        let icon;
        if (this.isMuted) {
            icon = 'volume-x';
        } else if (this.volume < 0.3) {
            icon = 'volume';
        } else if (this.volume < 0.7) {
            icon = 'volume-1';
        } else {
            icon = 'volume-2';
        }

        this.elements.muteBtn.innerHTML = `<i data-lucide="${icon}"></i>`;
        lucide.createIcons();
    },

    /**
     * 更新音量UI
     */
    updateVolumeUI() {
        this.elements.volumeFill.style.width = (this.volume * 100) + '%';
    },

    /**
     * 更新总时长显示
     */
    updateDuration() {
        if (!this.sound) return;
        const duration = this.sound.duration();
        this.elements.totalTime.textContent = this.formatTime(duration);
    },

    /**
     * 开始进度更新
     */
    startProgressUpdate() {
        this.stopProgressUpdate();
        this.progressInterval = setInterval(() => {
            this.updateProgress();
        }, 100);
    },

    /**
     * 停止进度更新
     */
    stopProgressUpdate() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
        }
    },

    /**
     * 更新进度
     */
    updateProgress() {
        if (!this.sound || !this.isReady) return;

        const seek = this.sound.seek() || 0;
        const duration = this.sound.duration() || 1;
        const percent = (seek / duration) * 100;

        this.elements.progressFill.style.width = percent + '%';
        this.elements.progressHandle.style.left = percent + '%';
        this.elements.currentTime.textContent = this.formatTime(seek);
    },

    /**
     * 保存播放进度
     */
    saveProgress() {
        if (!this.sound || !this.currentTrack) return;

        const seek = this.sound.seek() || 0;
        Storage.savePlaybackProgress(this.currentTrack.audioUrl, seek);
    },

    /**
     * 格式化时间
     * @param {number} seconds 秒数
     * @returns {string} 格式化后的时间
     */
    formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';

        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    },

    /**
     * 显示播放器
     */
    show() {
        this.elements.playerBar.style.display = 'flex';
        document.body.style.paddingBottom = '80px';
    },

    /**
     * 隐藏播放器
     */
    hide() {
        this.elements.playerBar.style.display = 'none';
        document.body.style.paddingBottom = '0';
    },

    /**
     * 关闭播放器
     */
    close() {
        this.stop();
        this.hide();
        this.currentTrack = null;
    },

    /**
     * 获取当前播放信息
     * @returns {Object|null}
     */
    getCurrentTrack() {
        return this.currentTrack;
    },

    /**
     * 检查是否正在播放
     * @returns {boolean}
     */
    isCurrentlyPlaying() {
        return this.isPlaying;
    },

    /**
     * 显示提示
     * @param {string} message 消息
     * @param {string} type 类型
     */
    showToast(message, type = 'info') {
        // 使用全局的 showToast 函数
        if (window.showToast) {
            window.showToast(message, type);
        }
    }
};

// 使 AudioPlayer 全局可用
window.AudioPlayer = AudioPlayer;
