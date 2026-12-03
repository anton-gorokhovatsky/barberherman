import { t } from './locale.mjs?v=20261203-document-surfaces';
import { createMotionPreference, createStageVideo } from './stage-video.mjs?v=20261203-document-surfaces';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const textScale = params.get('qa-text');
if (['125', '150', '200'].includes(textScale)) root.dataset.qaText = textScale;
if (params.get('qa-contrast') === 'more') root.dataset.qaContrast = 'more';
if (params.get('qa-safe-area') === 'iphone') root.dataset.qaSafeArea = 'iphone';

const motion = createMotionPreference();
const stageVideo = createStageVideo({
  mobileQuery: matchMedia('(max-width: 900px)'),
  prefersReducedMotion: motion.isReduced,
});
const toggle = document.querySelector('.motion-toggle');

function applyMotion() {
  motion.syncControl(toggle, t);
  stageVideo.refresh();
}

toggle?.addEventListener('click', () => {
  if (motion.toggle() !== null) applyMotion();
});
motion.watch(applyMotion);
applyMotion();
if (toggle) toggle.hidden = false;
