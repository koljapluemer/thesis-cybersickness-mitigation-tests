import { mountCreditsButton } from '../app/credits';

export type Overlay = {
  /** Replaces the message; `error` marks a problem that stops the run. */
  show(message: string, error?: boolean): void;
};

/** The experimenter's status card, top centre; leaves the scene and the VR button free. */
export function mountOverlay(container: HTMLElement, title: string): Overlay {
  const card = document.createElement('div');
  card.className = 'experiment-overlay';
  const heading = document.createElement('strong');
  heading.textContent = title;
  const message = document.createElement('p');
  card.append(heading, message);
  mountCreditsButton(card);
  container.append(card);

  return {
    show(text, error = false) {
      message.textContent = text;
      card.classList.toggle('error', error);
    },
  };
}
