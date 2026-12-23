const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { applyHeroDocument, renderHeroMedia, resolveHeroMedia } = require('../hero-media.js');

function createFakeDom() {
    const document = {
        createElement(tagName) {
            return {
                tagName: tagName.toUpperCase(),
                children: [],
                attributes: {},
                appendChild(child) {
                    this.children.push(child);
                },
                setAttribute(name, value) {
                    this.attributes[name] = value;
                },
            };
        },
    };
    const container = {
        children: [],
        replaceChildren(...children) {
            this.children = children;
        },
    };
    return { container, document };
}

test('resolves a public HTTPS MP4 URL', () => {
    assert.deepEqual(
        resolveHeroMedia({ mediaType: 'video', videoUrl: 'https://media.example.test/house.mp4?token=abc', title: 'House' }),
        { type: 'mp4', src: 'https://media.example.test/house.mp4?token=abc', title: 'House' },
    );
});

test('supports legacy video settings stored in mediaUrl', () => {
    assert.deepEqual(
        resolveHeroMedia({ mediaUrl: 'https://media.example.test/legacy.mp4' }),
        { type: 'mp4', src: 'https://media.example.test/legacy.mp4', title: 'Архитектурен проект' },
    );
});

test('rejects insecure or malformed video URLs', () => {
    for (const videoUrl of ['http://media.example.test/house.mp4', 'javascript:alert(1)', 'not a URL']) {
        assert.equal(resolveHeroMedia({ mediaType: 'video', videoUrl }), null);
    }
});

test('resolves standard YouTube watch and short links', () => {
    const videoId = 'dQw4w9WgXcQ';
    const urls = [
        `https://www.youtube.com/watch?v=${videoId}`,
        `https://youtu.be/${videoId}?si=share`,
        `https://youtube.com/shorts/${videoId}`,
        `https://m.youtube.com/embed/${videoId}`,
    ];

    for (const videoUrl of urls) {
        assert.deepEqual(
            resolveHeroMedia({ mediaType: 'video', videoUrl, title: 'Studio tour' }),
            { type: 'youtube', videoId, title: 'Studio tour' },
        );
    }
});

test('rejects malformed YouTube IDs and does not classify lookalike hosts as YouTube', () => {
    assert.equal(
        resolveHeroMedia({ mediaType: 'video', videoUrl: 'https://youtube.com/watch?v=short' }),
        null,
    );

    assert.deepEqual(
        resolveHeroMedia({ mediaType: 'video', videoUrl: 'https://youtube.com.example.test/watch?v=dQw4w9WgXcQ' }),
        {
            type: 'mp4',
            src: 'https://youtube.com.example.test/watch?v=dQw4w9WgXcQ',
            title: 'Архитектурен проект',
        },
    );
});

test('resolves HTTPS and inline image settings', () => {
    assert.deepEqual(
        resolveHeroMedia({ mediaType: 'image', mediaUrl: 'https://images.example.test/house.jpg', title: 'House exterior' }),
        { type: 'image', src: 'https://images.example.test/house.jpg', title: 'House exterior' },
    );

    assert.deepEqual(
        resolveHeroMedia({ mediaType: 'image', imageUrl: 'data:image/png;base64,aGVsbG8=' }),
        { type: 'image', src: 'data:image/png;base64,aGVsbG8=', title: 'Архитектурен проект' },
    );
});

test('rejects unsafe image sources and empty settings', () => {
    assert.equal(resolveHeroMedia({ mediaType: 'image', mediaUrl: 'javascript:alert(1)' }), null);
    assert.equal(resolveHeroMedia({ mediaType: 'image', mediaUrl: 'http://images.example.test/house.jpg' }), null);
    assert.equal(resolveHeroMedia({ mediaType: 'video', videoUrl: '' }), null);
    assert.equal(resolveHeroMedia(null), null);
});

test('renders images with descriptive alt text', () => {
    const { container, document } = createFakeDom();
    const image = renderHeroMedia(
        { mediaType: 'image', mediaUrl: 'https://images.example.test/house.jpg', title: 'House exterior' },
        { container, document },
    );

    assert.equal(image.tagName, 'IMG');
    assert.equal(image.src, 'https://images.example.test/house.jpg');
    assert.equal(image.alt, 'House exterior');
    assert.equal(image.decoding, 'async');
    assert.deepEqual(container.children, [image]);
});

test('renders MP4 video and configures playback', () => {
    const { container, document } = createFakeDom();
    const configuredVideos = [];
    const video = renderHeroMedia(
        { mediaType: 'video', videoUrl: 'https://media.example.test/house.mp4', title: 'House' },
        { container, document, configureVideoPlayback: (element) => configuredVideos.push(element) },
    );

    assert.equal(video.tagName, 'VIDEO');
    assert.equal(video.muted, true);
    assert.equal(video.loop, true);
    assert.equal(video.playsInline, true);
    assert.equal(video.preload, 'metadata');
    assert.equal(video.attributes['aria-label'], 'House – видео представяне');
    assert.equal(video.children[0].tagName, 'SOURCE');
    assert.equal(video.children[0].src, 'https://media.example.test/house.mp4');
    assert.equal(video.children[0].type, 'video/mp4');
    assert.deepEqual(configuredVideos, [video]);
    assert.deepEqual(container.children, [video]);
});

test('renders YouTube in the privacy-enhanced embed with muted autoplay', () => {
    const { container, document } = createFakeDom();
    const iframe = renderHeroMedia(
        { mediaType: 'video', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', title: 'Studio tour' },
        { container, document },
    );
    const embedUrl = new URL(iframe.src);

    assert.equal(iframe.tagName, 'IFRAME');
    assert.equal(embedUrl.hostname, 'www.youtube-nocookie.com');
    assert.equal(embedUrl.pathname, '/embed/dQw4w9WgXcQ');
    assert.equal(embedUrl.searchParams.get('autoplay'), '1');
    assert.equal(embedUrl.searchParams.get('mute'), '1');
    assert.equal(embedUrl.searchParams.get('loop'), '1');
    assert.equal(embedUrl.searchParams.get('playlist'), 'dQw4w9WgXcQ');
    assert.equal(iframe.title, 'Studio tour – видео');
    assert.equal(iframe.allowFullscreen, true);
    assert.equal(iframe.referrerPolicy, 'strict-origin-when-cross-origin');
    assert.deepEqual(container.children, [iframe]);
});

test('disables YouTube autoplay when reduced motion is preferred', () => {
    const { container, document } = createFakeDom();
    const iframe = renderHeroMedia(
        { mediaType: 'video', videoUrl: 'https://youtube.com/watch?v=dQw4w9WgXcQ' },
        { container, document, prefersReducedMotion: true },
    );
    const embedUrl = new URL(iframe.src);

    assert.equal(embedUrl.searchParams.get('controls'), '1');
    assert.equal(embedUrl.searchParams.has('autoplay'), false);
});

test('leaves the current hero media in place for invalid settings', () => {
    const { container, document } = createFakeDom();
    const existingMedia = { tagName: 'VIDEO' };
    container.children = [existingMedia];

    assert.equal(
        renderHeroMedia({ mediaType: 'video', videoUrl: 'javascript:alert(1)' }, { container, document }),
        null,
    );
    assert.deepEqual(container.children, [existingMedia]);
});

test('homepage includes and initializes its static MP4 fallback video', () => {
    const homepage = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
    const fallbackStart = homepage.indexOf('<video id="homeArchitectureVideo"');
    const fallbackEnd = homepage.indexOf('</video>', fallbackStart);

    assert.notEqual(fallbackStart, -1, 'expected a static homeArchitectureVideo fallback');
    assert.notEqual(fallbackEnd, -1, 'expected the fallback video to be closed');
    const fallbackMarkup = homepage.slice(fallbackStart, fallbackEnd + '</video>'.length);
    const sourceStart = fallbackMarkup.indexOf('<source');
    assert.notEqual(sourceStart, -1, 'expected the fallback to include a video source');
    const sourceEnd = fallbackMarkup.indexOf('>', sourceStart);
    assert.notEqual(sourceEnd, -1, 'expected the fallback video source tag to be complete');
    const sourceMarkup = fallbackMarkup.slice(sourceStart, sourceEnd + 1);

    assert.match(fallbackMarkup, /muted/);
    assert.match(fallbackMarkup, /loop/);
    assert.match(fallbackMarkup, /playsinline/);
    assert.ok(sourceMarkup.startsWith('<source src="https://'));
    assert.ok(sourceMarkup.includes('.mp4" type="video/mp4">'));
    assert.ok(homepage.includes('if (homeHeroVideo) configureHeroVideoPlayback(homeHeroVideo);'));
});

test('keeps the static fallback when the Firebase hero document is missing', () => {
    const { container, document } = createFakeDom();
    const fallbackVideo = { tagName: 'VIDEO' };
    container.children = [fallbackVideo];
    let dataReads = 0;
    const callbackCalls = [];

    const applied = applyHeroDocument({
        exists: false,
        data() {
            dataReads += 1;
            return { videoUrl: 'https://media.example.test/replacement.mp4' };
        },
    }, {
        onTitle: (title) => callbackCalls.push(['title', title]),
        onSubtitle: (subtitle) => callbackCalls.push(['subtitle', subtitle]),
        renderMedia: (heroData) => {
            callbackCalls.push(['media', heroData]);
            renderHeroMedia(heroData, { container, document });
        },
    });

    assert.equal(applied, false);
    assert.equal(dataReads, 0);
    assert.deepEqual(callbackCalls, []);
    assert.deepEqual(container.children, [fallbackVideo]);
});

test('applies hero data when the Firebase document exists', () => {
    const { container, document } = createFakeDom();
    const heroData = {
        title: 'New studio',
        subtitle: 'A refreshed description',
        mediaType: 'image',
        mediaUrl: 'https://images.example.test/new-studio.jpg',
    };
    const updatedText = [];

    const applied = applyHeroDocument({ exists: true, data: () => heroData }, {
        onTitle: (title) => updatedText.push(['title', title]),
        onSubtitle: (subtitle) => updatedText.push(['subtitle', subtitle]),
        renderMedia: (data) => renderHeroMedia(data, { container, document }),
    });

    assert.equal(applied, true);
    assert.deepEqual(updatedText, [
        ['title', 'New studio'],
        ['subtitle', 'A refreshed description'],
    ]);
    assert.equal(container.children[0].tagName, 'IMG');
    assert.equal(container.children[0].src, 'https://images.example.test/new-studio.jpg');
});

test('rejects malformed Firebase hero payloads without calling handlers', () => {
    const invalidPayloads = [null, undefined, 'invalid', 42, []];

    for (const heroData of invalidPayloads) {
        const calls = [];
        const applied = applyHeroDocument({ exists: true, data: () => heroData }, {
            onTitle: (title) => calls.push(['title', title]),
            onSubtitle: (subtitle) => calls.push(['subtitle', subtitle]),
            renderMedia: (data) => calls.push(['media', data]),
        });

        assert.equal(applied, false, `expected ${String(heroData)} to be rejected`);
        assert.deepEqual(calls, []);
    }
});

test('preserves the fallback for unsafe media in an existing Firebase hero document', () => {
    const { container, document } = createFakeDom();
    const fallbackVideo = { tagName: 'VIDEO' };
    container.children = [fallbackVideo];
    const heroData = { mediaType: 'video', videoUrl: 'javascript:alert(1)' };

    const applied = applyHeroDocument({ exists: true, data: () => heroData }, {
        renderMedia: (data) => renderHeroMedia(data, { container, document }),
    });

    assert.equal(applied, true);
    assert.deepEqual(container.children, [fallbackVideo]);
});
