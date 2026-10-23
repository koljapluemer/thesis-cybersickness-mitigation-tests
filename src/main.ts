import 'aframe';
import experiment from 'virtual:experiment';
import './style.css';
import { startExperiment } from './experiment/run';
import { startPlayground } from './playground/run';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('App root not found.');
}

// Built with `EXPERIMENT=…` (see doc/experiments.md): a fixed experiment, otherwise the playground.
void (experiment ? startExperiment(app, experiment) : startPlayground(app));
