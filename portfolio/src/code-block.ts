import {escapeHTML} from '@portabletext/to-html';
import {stripCppLineComments} from '../../shared/code-comments';

import {codeLanguage, codeLanguages} from "../../shared/code-languages";
export {codeLanguage, codeLanguages} from '../../shared/code-languages';

function codeIcon(name: 'fullscreen' | 'clipboard' | 'close') {
  return `<img class="ui-icon" src="/icons/${name}.svg" width="24" height="24" alt="">`;
}

export function renderCodeBlock(value: {code?: unknown; language?: unknown; filename?: unknown}): string {
  const source = typeof value.code === 'string' ? value.code : '';
  const filename = typeof value.filename === 'string' ? value.filename : '';
  const language = codeLanguage(typeof value.language === 'string' ? value.language : undefined, filename);
  const code = language === 'cpp' || language === 'c' ? stripCppLineComments(source) : source;
  const label = codeLanguages.find(([name]) => name === language)![1];
  return `<figure class="unit-code" data-language="${language}">
    <figcaption class="unit-code-toolbar"><span class="unit-code-name">${escapeHTML(filename || label)}</span>
      <span class="unit-code-language">${escapeHTML(label)}</span><div class="unit-code-actions">
        <button type="button" data-code-fullscreen aria-haspopup="dialog" aria-label="Open ${escapeHTML(filename || label)} fullscreen" title="Fullscreen">${codeIcon('fullscreen')}</button>
        <button type="button" data-code-copy aria-label="Copy ${escapeHTML(filename || label)} code" title="Copy code">${codeIcon('clipboard')}</button>
      </div></figcaption>
    <div class="unit-code-content"><pre tabindex="0" aria-label="${escapeHTML(filename || label)} code"><code>${escapeHTML(code)}</code></pre></div>
    <span class="sr-only" role="status" data-code-status></span>
  </figure>`;
}

export function bindCodeBlocks(container: HTMLElement) {
  const timers = new WeakMap<HTMLElement, number>();
  let popup: HTMLDialogElement | undefined;
  let returnButton: HTMLButtonElement | undefined;
  let pagePosition = {left: 0, top: 0};
  let closing = false;
  let paneObserver: ResizeObserver | undefined;

  function closePopup() {
    if (!popup?.open || closing) return;
    closing = true;
    const current = popup;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) current.close();
    else {
      const animation = current.animate([{opacity: 1, translate: '0 0'}, {opacity: 0, translate: '0 6px'}],
        {duration: 140, easing: 'ease-out'});
      void animation.finished.then(() => current.close(), () => current.close());
    }
  }

  function openPopup(block: HTMLElement, button: HTMLButtonElement) {
    if (!popup) {
      popup = document.createElement('dialog');
      popup.className = 'unit-code-dialog';
      popup.setAttribute('aria-labelledby', 'unit-code-dialog-title');
      popup.addEventListener('click', handleClick);
      popup.addEventListener('click', event => { if (event.target === popup) closePopup(); });
      popup.addEventListener('cancel', event => { event.preventDefault(); closePopup(); });
      popup.addEventListener('close', () => {
        paneObserver?.disconnect();
        closing = false;
        returnButton?.focus({preventScroll: true});
        window.scrollTo({...pagePosition, behavior: 'instant'});
        popup?.replaceChildren();
      });
      document.body.append(popup);
    }
    const fullCode = block.cloneNode(true) as HTMLElement;
    fullCode.className = 'unit-code';
    fullCode.removeAttribute('style');
    fullCode.removeAttribute('data-copied');
    fullCode.querySelector('.unit-code-name')!.id = 'unit-code-dialog-title';
    const close = fullCode.querySelector<HTMLButtonElement>('[data-code-fullscreen]')!;
    close.removeAttribute('data-code-fullscreen');
    close.removeAttribute('aria-haspopup');
    close.setAttribute('data-code-close', '');
    close.setAttribute('aria-label', 'Close code viewer');
    close.title = 'Close';
    close.innerHTML = codeIcon('close');
    const status = fullCode.querySelector('[data-code-status]');
    if (status) status.textContent = '';
    popup.replaceChildren(fullCode);
    returnButton = button;
    // Keyboard focus can start a smooth page scroll before activation. Finish
    // positioning the trigger, then freeze that position behind the modal.
    const triggerBounds = button.getBoundingClientRect();
    if (triggerBounds.top < 0 || triggerBounds.bottom > window.innerHeight) {
      button.scrollIntoView({block: 'center', behavior: 'instant'});
    }
    window.scrollTo({left: window.scrollX, top: window.scrollY, behavior: 'instant'});
    pagePosition = {left: window.scrollX, top: window.scrollY};
    popup.showModal();
    close.focus({preventScroll: true});
    const pane = fullCode.querySelector<HTMLElement>('.unit-code-content')!;
    function updateFades() {
      pane.style.setProperty('--code-top-fade', pane.scrollTop > 1 ? '32px' : '0px');
      pane.style.setProperty('--code-bottom-fade', pane.scrollHeight - pane.clientHeight - pane.scrollTop > 1 ? '32px' : '0px');
    }
    pane.addEventListener('scroll', updateFades, {passive: true});
    paneObserver = new ResizeObserver(updateFades);
    paneObserver.observe(pane);
    requestAnimationFrame(updateFades);
    if (!fullCode.dataset.highlighted) {
      const current = popup;
      void import('./code-highlighter').then(({highlightCodeBlocks}) => highlightCodeBlocks(current)).then(updateFades).catch(() => {});
    }
  }
  function handleClick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('[data-code-copy], [data-code-fullscreen], [data-code-close]');
    const block = button?.closest<HTMLElement>('.unit-code');
    if (!button || !block) return;
    if (button.hasAttribute('data-code-close')) { closePopup(); return; }
    if (button.hasAttribute('data-code-fullscreen')) { openPopup(block, button); return; }
    const status = block.querySelector<HTMLElement>('[data-code-status]');
    if (!navigator.clipboard?.writeText) {
      if (status) status.textContent = 'Copy unavailable. Select the code to copy it manually.';
      return;
    }
    void navigator.clipboard.writeText(block.querySelector('code')?.textContent ?? '').then(() => {
      if (status) status.textContent = 'Code copied.';
      block.dataset.copied = 'true';
      window.clearTimeout(timers.get(block));
      timers.set(block, window.setTimeout(() => {
        if (block.isConnected) delete block.dataset.copied;
      }, 420));
    }).catch(() => { if (status) status.textContent = 'Copy unavailable. Select the code to copy it manually.'; });
  }
  container.addEventListener('click', handleClick);
}
