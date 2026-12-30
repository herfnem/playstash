import { defineContentScript } from 'wxt/utils/define-content-script';
import { startPlayerController } from '../lib/player-controller';

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  world: 'MAIN',
  runAt: 'document_start',

  main: startPlayerController,
});
