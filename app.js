import { setErrorNotifier, setRenderFn, setScheduleCloudSaveFn, setScheduleRemindersFn, setAutoTickCheckFn, refreshCurrentDates } from "./habit/js/core.js";
import { ensureRankDefs } from "./habit/js/svg.js";
import { initUi } from "./habit/js/ui.js";
import { initializeFirebase, initSyncListeners, scheduleCloudSave, showSyncError } from "./habit/js/sync.js";
import { initPager, render, syncPagerH } from "./habit/js/views.js";
import { initActions, scheduleReminders, checkAutoTicks } from "./habit/js/actions.js";

setErrorNotifier(showSyncError);
setRenderFn(render);
setScheduleCloudSaveFn(scheduleCloudSave);
setScheduleRemindersFn(scheduleReminders);
setAutoTickCheckFn(checkAutoTicks);

ensureRankDefs();
initUi();
initPager();
initSyncListeners();
initActions();
render();
checkAutoTicks();

window.HabitApp = {
  render,
  onShow() {
    refreshCurrentDates();
    checkAutoTicks();
    render();
    requestAnimationFrame(() => syncPagerH());
  }
};
if (document.body.classList.contains("vh")) {
  requestAnimationFrame(() => syncPagerH());
}

void initializeFirebase();

const checkDayRollover = () => {
  const rolled = refreshCurrentDates();
  const ticked = checkAutoTicks();
  if (rolled && !ticked) render();
};
setInterval(checkDayRollover, 30000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkDayRollover();
});
