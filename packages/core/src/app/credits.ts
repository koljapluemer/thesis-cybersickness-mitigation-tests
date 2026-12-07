import credits from '../../CREDITS.md?raw';

/** A button that shows `CREDITS.md`, the attribution the CC-BY assets require, in a dialog. */
export function mountCreditsButton(container: HTMLElement): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'credits-dialog';
  const text = document.createElement('pre');
  text.textContent = credits;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', () => dialog.close());
  dialog.append(text, close);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'credits-button';
  button.textContent = 'Credits';
  button.addEventListener('click', () => {
    dialog.showModal();
    button.blur();
  });

  container.append(button, dialog);
}
