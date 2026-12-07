import { setErrorNotifier, setRenderFn, setScheduleCloudSaveFn, setScheduleRemindersFn, refreshCurrentDates } from "./habit/js/core.js";
import { ensureRankDefs } from "./habit/js/svg.js";
import { initUi } from "./habit/js/ui.js";
import { initializeFirebase, initSyncListeners, scheduleCloudSave, showSyncError } from "./habit/js/sync.js";
import { initPager, render, syncPagerH } from "./habit/js/views.js";
import { initActions, scheduleReminders } from "./habit/js/actions.js";

setErrorNotifier(showSyncError);
setRenderFn(render);
setScheduleCloudSaveFn(scheduleCloudSave);
setScheduleRemindersFn(scheduleReminders);

ensureRankDefs();
initUi();
initPager();
initSyncListeners();
initActions();
render();

window.HabitApp = {
  render,
  onShow() {
    refreshCurrentDates();
    render();
    requestAnimationFrame(() => syncPagerH());
  }
};
if (document.body.classList.contains("vh")) {
  requestAnimationFrame(() => syncPagerH());
}

void initializeFirebase();

const checkDayRollover = () => {
  if (refreshCurrentDates()) render();
};
setInterval(checkDayRollover, 30000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkDayRollover();
});
