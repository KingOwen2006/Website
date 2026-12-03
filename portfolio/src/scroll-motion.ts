const targets = '.about-row, .showcase .display-title, .card-window, .education-post, .feed-timeline-post, .shop-card';

export function installScrollMotion() {
  const main = document.querySelector('main');
  if (!main || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const revealed = new WeakSet<Element>();
  const pending = new Set<Element>();
  const playing = new Set<Animation>();
  const observer = new IntersectionObserver((entries) => {
    let delay = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting || reduced.matches) continue;
      observer.unobserve(entry.target);
      pending.delete(entry.target);
      revealed.add(entry.target);
      const about = entry.target.matches('.about-row');
      if (about) entry.target.classList.add('about-entering');
      // About eases up a little further, with a temporary blur only at its bottom edge.
      const animation = entry.target.animate([
        {opacity: about ? .15 : .65, translate: about ? '0 24px' : '0 10px'},
        {opacity: 1, translate: '0 0'},
      ], {duration: about ? 820 : 460, delay: Math.min(delay, 100), easing: about ? 'cubic-bezier(.22,0,.2,1)' : 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards'});
      delay += 35;
      playing.add(animation);
      const finish = () => { playing.delete(animation); entry.target.classList.remove('about-entering'); };
      void animation.finished.then(finish, finish);
    }
  }, {threshold: .08, rootMargin: '0px 0px -24px 0px'});

  function watch(element: Element) {
    if (revealed.has(element) || pending.has(element)) return;
    pending.add(element);
    if (!reduced.matches) observer.observe(element);
  }
  function discover(element: Element) {
    if (element.matches(targets)) watch(element);
    element.querySelectorAll(targets).forEach(watch);
  }
  discover(main);
  new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => { if (node instanceof Element) discover(node); });
    }
    for (const element of pending) {
      if (!element.isConnected) { observer.unobserve(element); pending.delete(element); }
    }
  }).observe(main, {childList: true, subtree: true});
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      observer.disconnect();
      playing.forEach((animation) => animation.cancel());
      playing.clear();
    } else pending.forEach((element) => observer.observe(element));
  });
}
