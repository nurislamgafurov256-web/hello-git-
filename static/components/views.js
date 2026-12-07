import * as home from './views/home.js';
import * as commerce from './views/commerce.js';
import * as information from './views/information.js';
import { configView } from './config-view.js';

export const V = { ...home, ...commerce, ...information, config: configView };
