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

    return { resolveHeroMedia };
});
