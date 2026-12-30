import {
  $, isDateKey, normalizeCareerResetHistory, stableSerialize,
  store, syncState, saveSyncMeta, markLocalDirty, saveLocalState, requestRender, requestAutoTickCheck
} from "./core.js";
import { toast, uiConfirm } from "./ui.js";

let firebaseConfig = null;
let firebaseAuthSdk = null;
let firebaseFirestoreSdk = null;
let firebaseAuth = null;
let firestoreDb = null;
let googleProvider = null;
let firebaseUser = null;
let authOriginAllowed = false;
let cloudSyncReady = false;
let resolvingConflict = false;
let stopCloudSnapshot = null;
let cloudSaveTimer = null;
let cloudWriteChain = Promise.resolve();
let lastSyncedState = null;
const syncClientId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const SYNC_SPINNER_HTML = '<svg class="sync-spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"/><path d="M12 3a9 9 0 0 1 9 9" stroke-linecap="round"/></svg>';
const CLOUD_ICON_HTML = '<svg class="sync-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/></svg>';

function syncIdleHtml(user) {
  const signedIn = !!user;
  return CLOUD_ICON_HTML +
    `<i class="sync-badge ${signedIn ? "in" : "out"}" aria-hidden="true"></i>` +
    `<span class="sync-label">${signedIn ? "Đã đăng nhập" : "Chưa đăng nhập"}</span>`;
}

function setSyncStatus(message, isError = false) {
  const button = $("syncBtn");
  const syncing = !!message && !isError;
  button.classList.toggle("syncing", syncing);
  button.setAttribute("aria-busy", String(syncing));

  if (syncing) {
    if (!button.dataset.idleTitle) {
      button.dataset.idleTitle = firebaseUser
        ? "Đang đăng nhập — bấm để đăng xuất"
        : "Đăng nhập Google để đồng bộ";
    }
    button.innerHTML = SYNC_SPINNER_HTML;
    button.title = "Đang đồng bộ dữ liệu";
    button.setAttribute("aria-label", "Đang đồng bộ dữ liệu");
  } else {
    button.innerHTML = syncIdleHtml(firebaseUser);
    button.classList.toggle("is-in", !!firebaseUser);
    button.classList.toggle("is-out", !firebaseUser);
    const title = button.dataset.idleTitle || "";
    if (title) {
      button.title = title;
      button.setAttribute("aria-label", title);
    }
  }

  if (isError && message) toast(message);
}

function firebaseErrorMessage(error) {
  if (error?.code === "auth/unauthorized-domain") return `Thêm domain "${location.hostname}" vào Authentication > Settings > Authorized domains (${firebaseConfig?.projectId || "Firebase"}).`;
  if (error?.code === "auth/operation-not-allowed" || error?.code === "auth/configuration-not-found") return "Bật Google trong Firebase Console > Authentication > Sign-in method.";
  if (error?.code === "permission-denied" || error?.code === "firestore/permission-denied") return "Firestore từ chối quyền. Kiểm tra Security Rules.";
  return error?.message || "Lỗi Firebase không xác định.";
}

export function showSyncError(context, error) {
  console.error(context, error);
  setSyncStatus(`${context}: ${firebaseErrorMessage(error)}`, true);
}

function updateSyncButton(user) {
  const button = $("syncBtn");
  button.dataset.idleTitle = user
    ? `Đã đồng bộ: ${user.email || user.displayName || "Google"} (Bấm để đăng xuất)`
    : "Đăng nhập Google để đồng bộ";
  button.classList.toggle("is-in", !!user);
  button.classList.toggle("is-out", !user);
  if (button.classList.contains("syncing")) return;
  button.innerHTML = syncIdleHtml(user);
  button.title = button.dataset.idleTitle;
  button.setAttribute("aria-label", button.title);
}

function parseRemoteState(data) {
  if (!Array.isArray(data?.habits)) throw new Error("Dữ liệu users/{uid} không chứa danh sách habits hợp lệ.");
  return {
    habits: data.habits,
    globalRest: data.globalRest && typeof data.globalRest === "object" && !Array.isArray(data.globalRest) ? data.globalRest : {},
    careerStartKey: isDateKey(data.careerStartKey) ? data.careerStartKey : null,
    careerResetHistory: normalizeCareerResetHistory(data.careerResetHistory)
  };
}

function applyRemoteState(remoteState, remoteSignature, remoteRev, uid, toastMessage) {
  store.applyingCloudState = true;
  try {
    store.habits = remoteState.habits;
    store.globalRest = remoteState.globalRest;
    store.careerStartKey = remoteState.careerStartKey;
    store.careerResetHistory = remoteState.careerResetHistory;
    lastSyncedState = remoteSignature;
    store.syncMeta = { uid, rev: remoteRev, dirty: false };
    saveSyncMeta();
    saveLocalState();
    requestRender();
    requestAutoTickCheck();
  } finally {
    store.applyingCloudState = false;
  }
  if (toastMessage) toast(toastMessage);
}

async function resolveSyncConflict(remoteState, remoteSignature, remoteRev, user) {
  if (resolvingConflict || firebaseUser?.uid !== user.uid) return;
  resolvingConflict = true;
  try {
    const useCloud = await uiConfirm(
      "Trên thiết bị này có dữ liệu thay đổi khi chưa đồng bộ, khác với dữ liệu đang lưu trên đám mây.\n\nBạn nên tải dữ liệu từ đám mây về để tránh ghi đè nhầm dữ liệu máy khác.",
      { title: "Xung đột đồng bộ", icon: "⚠️", okText: "Tải từ đám mây", cancelText: "Giữ bản máy này" }
    );
    if (firebaseUser?.uid !== user.uid) return;
    if (useCloud) {
      cloudSyncReady = true;
      applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
      setSyncStatus("");
      return;
    }
    const confirmOverwrite = await uiConfirm(
      "Dữ liệu trên đám mây (và các thiết bị khác) sẽ bị thay thế bằng dữ liệu hiện tại của thiết bị này. Bạn chắc chắn chứ?",
      { title: "Xác nhận ghi đè đám mây", icon: "⚠️", okText: "Ghi đè đám mây", cancelText: "Tải từ đám mây", danger: true }
    );
    if (firebaseUser?.uid !== user.uid) return;
    if (confirmOverwrite) {
      store.syncMeta = { uid: user.uid, rev: remoteRev, dirty: true };
      saveSyncMeta();
      cloudSyncReady = true;
      lastSyncedState = null;
      await flushCloudSave(user.uid);
    } else {
      cloudSyncReady = true;
      applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
      setSyncStatus("");
    }
  } finally {
    resolvingConflict = false;
  }
}

export async function flushCloudSave(uid = firebaseUser?.uid) {
  if (cloudSaveTimer) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  if (!uid || !firebaseUser || firebaseUser.uid !== uid || !cloudSyncReady || resolvingConflict || !firebaseFirestoreSdk) return false;

  const stateToSave = syncState();
  const signature = stableSerialize(stateToSave);
  if (!store.syncMeta.dirty && signature === lastSyncedState) return true;

  const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", uid);
  const write = cloudWriteChain.catch(() => {}).then(async () => {
    if (typeof firebaseFirestoreSdk.runTransaction === "function") {
      return firebaseFirestoreSdk.runTransaction(firestoreDb, async tx => {
        const snap = await tx.get(ref);
        let remoteRev = 0;
        if (snap.exists()) {
          const remoteData = snap.data();
          remoteRev = Number.isFinite(Number(remoteData?.syncRev)) ? Number(remoteData.syncRev) : 0;
          if (store.syncMeta.uid !== uid || store.syncMeta.rev !== remoteRev) {
            return { conflict: true, remoteData, remoteRev };
          }
        }
        const nextRev = remoteRev + 1;
        tx.set(ref, {
          ...stateToSave,
          syncRev: nextRev,
          writerId: syncClientId,
          updatedAt: firebaseFirestoreSdk.serverTimestamp()
        });
        return { conflict: false, rev: nextRev };
      });
    }
    const nextRev = (store.syncMeta.uid === uid ? store.syncMeta.rev : 0) + 1;
    await firebaseFirestoreSdk.setDoc(ref, {
      ...stateToSave,
      syncRev: nextRev,
      writerId: syncClientId,
      updatedAt: firebaseFirestoreSdk.serverTimestamp()
    });
    return { conflict: false, rev: nextRev };
  });
  cloudWriteChain = write;

  try {
    const result = await write;
    if (firebaseUser?.uid !== uid) return false;
    if (result?.conflict) {
      const remoteState = parseRemoteState(result.remoteData);
      const remoteSignature = stableSerialize(remoteState);
      if (remoteSignature === signature) {
        lastSyncedState = remoteSignature;
        store.syncMeta = { uid, rev: result.remoteRev, dirty: false };
        saveSyncMeta();
        setSyncStatus("");
        return true;
      }
      await resolveSyncConflict(remoteState, remoteSignature, result.remoteRev, firebaseUser);
      return false;
    }
    lastSyncedState = signature;
    store.syncMeta = { uid, rev: result?.rev ?? store.syncMeta.rev + 1, dirty: false };
    saveSyncMeta();
    if (firebaseUser?.uid === uid) setSyncStatus("");
    return true;
  } catch (error) {
    showSyncError("Không thể lưu lên Firestore", error);
    return false;
  }
}

export function scheduleCloudSave() {
  if (store.applyingCloudState) return;
  markLocalDirty();
  saveLocalState();
  if (!firebaseUser || !cloudSyncReady || resolvingConflict || !firebaseFirestoreSdk) return;
  if (!store.syncMeta.dirty && stableSerialize(syncState()) === lastSyncedState) return;
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  setSyncStatus("Đang đồng bộ…");
  const uid = firebaseUser.uid;
  cloudSaveTimer = setTimeout(() => { void flushCloudSave(uid); }, 600);
}

export function save() {
  markLocalDirty();
  saveLocalState();
  scheduleCloudSave();
}

async function receiveCloudSnapshot(snapshot, user) {
  if (firebaseUser?.uid !== user.uid || resolvingConflict) return;
  try {
    if (!snapshot.exists()) {
      if (snapshot.metadata?.fromCache) {
        setSyncStatus("Đang kiểm tra dữ liệu máy chủ…");
        return;
      }
      cloudSyncReady = true;
      lastSyncedState = null;
      store.syncMeta = { uid: user.uid, rev: 0, dirty: true };
      saveSyncMeta();
      setSyncStatus("Đang tải dữ liệu lên Firebase…");
      scheduleCloudSave();
      return;
    }

    if (snapshot.metadata?.hasPendingWrites) return;

    const data = snapshot.data();
    const remoteState = parseRemoteState(data);
    const remoteRev = Number.isFinite(Number(data.syncRev)) ? Number(data.syncRev) : 0;
    const remoteSignature = stableSerialize(remoteState);
    const localSignature = stableSerialize(syncState());
    const firstSnapshot = !cloudSyncReady;

    if (firstSnapshot) {
      if (remoteSignature === localSignature) {
        cloudSyncReady = true;
        lastSyncedState = remoteSignature;
        store.syncMeta = { uid: user.uid, rev: remoteRev, dirty: false };
        saveSyncMeta();
        setSyncStatus("");
        return;
      }
      if (store.syncMeta.dirty && store.syncMeta.uid === user.uid && store.syncMeta.rev === remoteRev) {
        cloudSyncReady = true;
        lastSyncedState = remoteSignature;
        scheduleCloudSave();
        return;
      }
      if (store.syncMeta.dirty) {
        await resolveSyncConflict(remoteState, remoteSignature, remoteRev, user);
        return;
      }
      cloudSyncReady = true;
      applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã tải dữ liệu từ Firebase");
      setSyncStatus("");
      return;
    }

    if (data.writerId === syncClientId && remoteRev <= store.syncMeta.rev) {
      store.syncMeta = { uid: user.uid, rev: Math.max(store.syncMeta.rev, remoteRev), dirty: false };
      saveSyncMeta();
      lastSyncedState = remoteSignature;
      setSyncStatus("");
      return;
    }

    if (remoteSignature !== localSignature) {
      if (!store.syncMeta.dirty) {
        applyRemoteState(remoteState, remoteSignature, remoteRev, user.uid, "Đã cập nhật từ thiết bị khác");
      } else if (remoteRev > store.syncMeta.rev) {
        await resolveSyncConflict(remoteState, remoteSignature, remoteRev, user);
        return;
      }
    } else {
      lastSyncedState = remoteSignature;
      store.syncMeta = { uid: user.uid, rev: remoteRev, dirty: false };
      saveSyncMeta();
    }
    setSyncStatus("");
  } catch (error) {
    cloudSyncReady = false;
    showSyncError("Không thể đọc dữ liệu Firestore", error);
  }
}

async function refreshCloudSnapshot() {
  if (!firebaseUser || !firebaseFirestoreSdk || resolvingConflict) return;
  try {
    const user = firebaseUser;
    const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", user.uid);
    const snap = typeof firebaseFirestoreSdk.getDocFromServer === "function"
      ? await firebaseFirestoreSdk.getDocFromServer(ref)
      : await firebaseFirestoreSdk.getDoc(ref);
    if (firebaseUser?.uid !== user.uid) return;
    await receiveCloudSnapshot(snap, user);
  } catch { /* offline or server unreachable; listener remains active */ }
}

function handleAuthStateChange(user) {
  if (stopCloudSnapshot) {
    stopCloudSnapshot();
    stopCloudSnapshot = null;
  }
  if (cloudSaveTimer) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  firebaseUser = user;
  cloudSyncReady = false;
  lastSyncedState = null;
  if (!authOriginAllowed) {
    updateSyncButton(null);
    setSyncStatus("");
    return;
  }
  updateSyncButton(user);

  if (!user) {
    setSyncStatus("");
    return;
  }

  setSyncStatus("Đang kết nối Firestore…");
  const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", user.uid);
  stopCloudSnapshot = firebaseFirestoreSdk.onSnapshot(
    ref,
    snapshot => { void receiveCloudSnapshot(snapshot, user); },
    error => {
      cloudSyncReady = false;
      showSyncError("Lỗi kết nối Firestore", error);
    }
  );
}

export async function initializeFirebase() {
  const button = $("syncBtn");
  try {
    let loadedConfig = null;
    try {
      const cfgRes = await fetch("/api/firebase-config", { cache: "no-store" });
      const cfgPayload = cfgRes.ok ? await cfgRes.json() : null;
      if (cfgPayload?.configured && cfgPayload.config?.apiKey) loadedConfig = cfgPayload.config;
    } catch {}
    if (!loadedConfig) {
      try {
        const fileRes = await fetch("./firebase-applet-config.json", { cache: "no-store" });
        const filePayload = fileRes.ok ? await fileRes.json() : null;
        if (filePayload?.apiKey) loadedConfig = filePayload;
      } catch {}
    }
    if (!loadedConfig?.apiKey) {
      button.disabled = true;
      updateSyncButton(null);
      setSyncStatus("");
      return;
    }
    firebaseConfig = loadedConfig;
    const version = "13.4.0";
    const [appSdk, authSdk, firestoreSdk] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
    ]);
    firebaseAuthSdk = authSdk;
    firebaseFirestoreSdk = firestoreSdk;
    const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(firebaseConfig);
    firebaseAuth = authSdk.getAuth(app);
    firestoreDb = firebaseConfig.firestoreDatabaseId
      ? firestoreSdk.getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : firestoreSdk.getFirestore(app);
    if (typeof firestoreSdk.getDocFromServer === "function") {
      void firestoreSdk.getDocFromServer(firestoreSdk.doc(firestoreDb, "test", "connection")).catch(err => {
        if (err instanceof Error && err.message.includes("the client is offline")) {
          console.error("Please check your Firebase configuration.");
        }
      });
    }
    googleProvider = new authSdk.GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
    authOriginAllowed = location.protocol === "https:" || (location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname));
    button.disabled = !authOriginAllowed;
    authSdk.onAuthStateChanged(firebaseAuth, handleAuthStateChange, error => {
      showSyncError("Lỗi xác thực Firebase", error);
    });
  } catch {
    button.disabled = true;
    updateSyncButton(null);
    setSyncStatus("");
  }
}

export function initSyncListeners() {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (cloudSaveTimer && firebaseUser && cloudSyncReady && store.syncMeta.dirty) void flushCloudSave(firebaseUser.uid);
    } else if (firebaseUser) {
      void refreshCloudSnapshot().then(() => {
        if (store.syncMeta.dirty && cloudSyncReady) void flushCloudSave(firebaseUser.uid);
      });
    }
  });
  window.addEventListener("pagehide", () => {
    if (cloudSaveTimer && firebaseUser && cloudSyncReady && store.syncMeta.dirty) void flushCloudSave(firebaseUser.uid);
  });
  window.addEventListener("online", () => {
    if (firebaseUser) {
      void refreshCloudSnapshot().then(() => {
        if (store.syncMeta.dirty && cloudSyncReady) void flushCloudSave(firebaseUser.uid);
      });
    }
  });

  $("syncBtn").onclick = async () => {
    const button = $("syncBtn");
    if (!firebaseAuthSdk || !firebaseAuth) return;
    if (firebaseUser && !(await uiConfirm("Dữ liệu của bạn vẫn được lưu trên đám mây. Bạn có chắc muốn đăng xuất không?", { title: "Đăng xuất", icon: "🚪", okText: "Đăng xuất", danger: true }))) return;
    button.disabled = true;
    try {
      if (firebaseUser) {
        if (cloudSyncReady && !await flushCloudSave(firebaseUser.uid)) return;
        await firebaseAuthSdk.signOut(firebaseAuth);
      } else if (window.FocusDesktop?.signInWithGoogle || window.FocusAndroid?.signInWithGoogle) {
        const r = window.FocusDesktop?.signInWithGoogle
          ? await window.FocusDesktop.signInWithGoogle()
          : await new Promise(res => {
            const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
            const done = val => { delete window.__focusAndroidAuthResult; res(val); };
            window.__focusAndroidAuthResult = done;
            const ok = window.FocusAndroid.signInWithGoogle(nonce);
            if (ok === false) done({ ok: false, error: "open_browser_failed" });
          });
        if (!r || !r.ok) {
          if (!r?.cancelled) toast(r?.error === "auth/timeout" ? "Hết thời gian chờ đăng nhập từ trình duyệt." : "Không đăng nhập được.");
          return;
        }
        const cred = firebaseAuthSdk.GoogleAuthProvider.credential(r.idToken || null, r.accessToken || null);
        await firebaseAuthSdk.signInWithCredential(firebaseAuth, cred);
      } else {
        await firebaseAuthSdk.signInWithPopup(firebaseAuth, googleProvider);
      }
    } catch (error) {
      showSyncError(firebaseUser ? "Không thể đăng xuất" : "Đăng nhập Google thất bại", error);
    } finally {
      button.disabled = false;
    }
  };

  if (store.needsStateMigration) save();
}
