(function attachHeroMedia(root, factory) {
    const api = factory();

    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.HeroMedia = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function createHeroMedia() {
    function parseHttpsUrl(value) {
        if (typeof value !== 'string') return null;

        try {
            const url = new URL(value.trim());
            return url.protocol === 'https:' ? url : null;
        } catch {
            return null;
        }
    }

    function isYouTubeHost(hostname) {
        return hostname === 'youtu.be' || hostname === 'youtube.com' || hostname.endsWith('.youtube.com');
    }

    function getYouTubeVideoId(url) {
        const hostname = url.hostname.toLowerCase();
        if (!isYouTubeHost(hostname)) return null;

        let videoId = '';
        if (hostname === 'youtu.be') {
            videoId = url.pathname.split('/').filter(Boolean)[0] || '';
        } else if (url.pathname === '/watch') {
            videoId = url.searchParams.get('v') || '';
        } else {
            videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/i)?.[1] || '';
        }

        return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : '';
    }

    function resolveHeroMedia(heroData) {
        if (!heroData || typeof heroData !== 'object') return null;

        const mediaType = heroData.mediaType === 'image' ? 'image' : 'video';
        const mediaUrl = mediaType === 'image'
            ? heroData.mediaUrl || heroData.imageUrl
            : heroData.videoUrl || heroData.mediaUrl;
        if (typeof mediaUrl !== 'string' || !mediaUrl.trim()) return null;

        const title = typeof heroData.title === 'string' && heroData.title.trim()
            ? heroData.title.trim()
            : 'Архитектурен проект';
        const trimmedUrl = mediaUrl.trim();

        if (mediaType === 'image') {
            const isInlineImage = /^data:image\/(?:avif|gif|jpe?g|png|webp);base64,/i.test(trimmedUrl);
            const httpsImageUrl = parseHttpsUrl(trimmedUrl);
            if (!isInlineImage && !httpsImageUrl) return null;

            return { type: 'image', src: httpsImageUrl ? httpsImageUrl.href : trimmedUrl, title };
        }

        const videoUrl = parseHttpsUrl(trimmedUrl);
        if (!videoUrl) return null;

        const hostname = videoUrl.hostname.toLowerCase();
        if (isYouTubeHost(hostname)) {
            const videoId = getYouTubeVideoId(videoUrl);
            return videoId ? { type: 'youtube', videoId, title } : null;
        }

        return { type: 'mp4', src: videoUrl.href, title };
    }

    function renderHeroMedia(heroData, options = {}) {
        const {
            container,
            document,
            prefersReducedMotion = false,
            configureVideoPlayback = () => {},
        } = options;
        if (!container || !document) return null;

        const media = resolveHeroMedia(heroData);
        if (!media) return null;

        if (media.type === 'image') {
            const image = document.createElement('img');
            image.src = media.src;
            image.alt = media.title;
            image.decoding = 'async';
            container.replaceChildren(image);
            return image;
        }

        if (media.type === 'youtube') {
            const iframe = document.createElement('iframe');
            const params = new URLSearchParams({ playsinline: '1', rel: '0' });
            if (prefersReducedMotion) {
                params.set('controls', '1');
            } else {
                params.set('autoplay', '1');
                params.set('mute', '1');
                params.set('loop', '1');
                params.set('playlist', media.videoId);
                params.set('controls', '0');
            }
            iframe.src = `https://www.youtube-nocookie.com/embed/${media.videoId}?${params.toString()}`;
            iframe.title = `${media.title} – видео`;
            iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
            iframe.allowFullscreen = true;
            iframe.referrerPolicy = 'strict-origin-when-cross-origin';
            container.replaceChildren(iframe);
            return iframe;
        }

        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('aria-label', `${media.title} – видео представяне`);
        const source = document.createElement('source');
        source.src = media.src;
        source.type = 'video/mp4';
        video.appendChild(source);
        container.replaceChildren(video);
        configureVideoPlayback(video);
        return video;
    }

    function applyHeroDocument(heroDocument, handlers = {}) {
        if (!heroDocument?.exists || typeof heroDocument.data !== 'function') return false;

        const heroData = heroDocument.data();
        if (!heroData || typeof heroData !== 'object' || Array.isArray(heroData)) return false;

        if (heroData.title) handlers.onTitle?.(heroData.title);
        if (heroData.subtitle) handlers.onSubtitle?.(heroData.subtitle);
        handlers.renderMedia?.(heroData);
        return true;
    }

    return { applyHeroDocument, resolveHeroMedia, renderHeroMedia };
});
