const assert = require('node:assert/strict');
const test = require('node:test');
const { resolveHeroMedia } = require('../hero-media.js');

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
