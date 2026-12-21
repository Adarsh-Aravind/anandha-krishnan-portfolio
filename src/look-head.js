// Runs in the head of every page. ?look=beige shows the white and beige version, and links keep it.
if (/[?&]look=beige\b/.test(location.search)) {
  document.documentElement.dataset.look = 'beige';
  addEventListener('DOMContentLoaded', () => {
    for (const a of document.querySelectorAll('a[href]:not([href^="#"])')) {
      const u = new URL(a.getAttribute('href'), location.href);
      if (u.origin !== location.origin || /\.(pdf|txt)$/.test(u.pathname)) continue;
      u.search = '?look=beige';
      a.href = u.href;
    }
  });
}
