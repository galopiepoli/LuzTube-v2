const APP_URL = 'https://io.github.galopiepoli.luztube/assets/index.html';

function isEmbedUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://www.youtube-nocookie.com'
      && !url.username && !url.password
      && !['/embed/videoseries','/embed/live_stream'].includes(url.pathname)
      && !url.searchParams.has('list') && !url.searchParams.has('playlist')
      && /^\/embed\/[A-Za-z0-9_-]{11}$/.test(url.pathname);
  } catch {
    return false;
  }
}

module.exports = { APP_URL, isEmbedUrl };
