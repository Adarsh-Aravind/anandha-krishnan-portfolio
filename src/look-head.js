// Runs in the head of every page. The site is white and beige; ?look=bright shows the earlier bright version, and links keep it.
if (/[?&]look=bright\b/.test(location.search)) {
  document.documentElement.dataset.look = 'bright';
  addEventListener('DOMContentLoaded', () => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#ff9dc4');
    for (const a of document.querySelectorAll('a[href]:not([href^="#"])')) {
      const u = new URL(a.getAttribute('href'), location.href);
      if (u.origin !== location.origin || /\.(pdf|txt)$/.test(u.pathname)) continue;
      u.search = '?look=bright';
      a.href = u.href;
    }
  });
}
