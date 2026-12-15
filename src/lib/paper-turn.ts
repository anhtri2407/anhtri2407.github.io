const motion = matchMedia('(prefers-reduced-motion: no-preference)');

export function turnPaper(page: HTMLDialogElement, next: HTMLDialogElement, step: number, open: () => void) {
  if (!page.open || page.hasAttribute('data-leaving')) return;
  const swap = () => {
    page.removeAttribute('data-leaving');
    if (!page.open) return;
    next.dataset.turning = step > 0 ? 'next' : 'previous';
    page.close();
    open();
    next.addEventListener('close', () => delete next.dataset.turning, {once:true});
  };
  if (!motion.matches) return swap();
  page.setAttribute('data-leaving','');
  const reading = page.querySelector('.reading')!;
  const fade = reading.animate(
    [{opacity:1,translate:'0'}, {opacity:0,translate:`${step * -12}px 0`}],
    {duration:145,easing:'ease-in',fill:'forwards'},
  );
  fade.onfinish = () => {
    fade.cancel();
    swap();
  };
  page.addEventListener('close', () => {
    fade.cancel();
    page.removeAttribute('data-leaving');
  }, {once:true});
}
