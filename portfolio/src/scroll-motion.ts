const targets = [
  '.about-row', '.showcase .display-title', '.card-window',
  '.listing-content > header', '.education-post', '.feed-timeline-post',
  '.shop-heading', '.shop-account-link', '.shop-toolbar', '.shop-card',
  '.settings-back', '.settings-content > .display-title', '.settings-panel',
  '.education-unit-header', '.education-article > .education-article-action',
  '.education-section-card', '.education-word-count', '#education-unit-body > *',
  '.account-auth', '.account-toolbar', '.account-order', '.account-back',
  '.project-card', '#project-listing > header', '.project-detail > header', '.project-viewer', '.project-detail-description',
].join(', ');

export function installScrollMotion() {
  const main = document.querySelector('main');
  if (!main) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const content = new Set<HTMLElement>();
  let frame = 0;

  function discover() {
    for (const element of content) {
      if (!main!.contains(element)) content.delete(element);
    }
    main!.querySelectorAll<HTMLElement>(targets).forEach((element) => {
      // Avoid multiplying opacity on nested content groups.
      if (!element.parentElement?.closest(targets)) content.add(element);
    });
  }

  function update() {
    frame = 0;
    const height = window.innerHeight;
    const elements = [...content];
    // Read positions together and subtract our own translation to avoid feedback.
    const positions = elements.map((element) => {
      const translation = Number.parseFloat(element.style.translate.split(' ')[1] || '0');
      return element.getBoundingClientRect().top - translation;
    });
    elements.forEach((element, index) => {
      if (reduced.matches) {
        element.style.removeProperty('opacity');
        element.style.removeProperty('translate');
        element.classList.remove('scroll-reveal');
        return;
      }
      const progress = Math.max(0, Math.min(1, (height * .96 - positions[index]) / (height * .28)));
      const eased = progress * progress * (3 - 2 * progress);
      element.classList.add('scroll-reveal');
      element.style.opacity = String(eased);
      element.style.translate = `0 ${(1 - eased) * 14}px`;
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  discover();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  reduced.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(main);
  // Feed, shop and education content arrives after the initial page load.
  new MutationObserver(() => { discover(); schedule(); })
    .observe(main, { childList: true, subtree: true });
  schedule();
}
