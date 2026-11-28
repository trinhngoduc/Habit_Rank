    const RANKS = ["Quân Dịch", "Tiểu Công", "Lập Công", "Đại Công", "Kỳ Công", "Thần Công"];
    const DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    const ICON_LIST = ["✨", "📚", "💧", "💪", "🧘", "🏃", "🛌", "✍️", "🍎", "💻", "🎯", "🧠"];
    const $ = id => document.getElementById(id);
    const pad = n => String(n).padStart(2, "0");
    const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

    const nowTime = new Date();
    const today = new Date(nowTime);
    today.setHours(0, 0, 0, 0);
    const tk = key(today);
    const yk = key(add(today, -1));
    const week = Array.from({ length: 7 }, (_, i) => add(today, i - (today.getDay() + 6) % 7));

    // ---- SVG 6 Bậc Rank ----
    const RC = [
      ["#F5C48E", "#C87A32", "#5E2B08", "#FFE8CC", "#3B1803"], // 1. Đồng
      ["#FFFFFF", "#BCCAD8", "#52657A", "#FFFFFF", "#2B3847"], // 2. Bạc (không cánh)
      ["#FFF7B2", "#F7B801", "#8F5B00", "#FFFBE0", "#593700"], // 3. Vàng - 1 cặp cánh + Kiếm
      ["#E6FCFF", "#18D2F8", "#005E8A", "#FFFFFF", "#003554"], // 4. Kim Cương - Sư Tử Băng
      ["#FFD6DA", "#E6192E", "#6B000D", "#FFF0F2", "#3D0007"], // 5. Cao Thủ - Rồng Đỏ
      ["#FFF3B0", "#FF7B00", "#C9182B", "#FFFFFF", "#6A040F"]  // 6. Thần Thoại - Phượng Hoàng
    ];
    const SH = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5C14.2 40 8.5 33 8.5 23.5V10Z";
    const SH_IN = "M22 8.2L32.4 12.2V23.5C32.4 31 27.8 36.8 22 40.5C16.2 36.8 11.6 31 11.6 23.5V12.2Z";
    const SH_R = "M22 5L35.5 10V23.5C35.5 33 29.8 40 22 44.5Z";

    function armorWings(i, dark) {
      // Đồng & Bạc: Không có cánh hai bên
      if (i <= 2) {
        return `<path d="M14 7L22 3L30 7L28 9.5H16Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>` +
               `<path d="M18.5 41.5L22 46.8L25.5 41.5Z" fill="url(#g${i})" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Vàng: 1 cặp cánh
      if (i === 3) {
        return `<path d="M8.5 13L1.5 9L4.5 20.5L8.5 22.5ZM35.5 13L42.5 9L39.5 20.5L35.5 22.5Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M13 7L16 1.5L22 4.5L28 1.5L31 7Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M17.5 41L22 47.5L26.5 41Z" fill="url(#g3)" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Kim Cương: 2 cặp cánh
      if (i === 4) {
        return `<path d="M8.5 11L1 6.5L3.2 16.5L8.5 18.5ZM8.5 19.5L2 18.5L5.2 27L8.5 27ZM35.5 11L43 6.5L40.8 16.5L35.5 18.5ZM35.5 19.5L42 18.5L38.8 27L35.5 27Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M12 7.5L15 1.5L19 4.8L22 0.8L25 4.8L29 1.5L32 7.5Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="M17.5 41L22 47.8L26.5 41Z" fill="url(#g4)" stroke="${dark}" stroke-width="1.1"/>`;
      }
      // Cao Thủ: 3 cặp cánh
      return `<path d="M9 9.5L0.5 2.5L2.5 14L8.5 16ZM8.5 16L0.5 15L3.5 23L8.5 24ZM8.5 24L2 25L5.5 33L9.5 32ZM35 9.5L43.5 2.5L41.5 14L35.5 16ZM35.5 16L43.5 15L40.5 23L35.5 24ZM35.5 24L42 25L38.5 33L34.5 32Z" fill="url(#g5)" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round"/>` +
             `<path d="M11 8L13.5 1L18 5.2L22 0.5L26 5.2L30.5 1L33 8Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>` +
             `<path d="M17 40.5L22 48L27 40.5L22 43Z" fill="url(#g5)" stroke="#FF8A96" stroke-width="1" stroke-linejoin="round"/>`;
    }

    function emblem(i, dark, mid) {
      // Đồng & Bạc: Vạch giáp
      if (i <= 2) {
        let s = "";
        for (let k = 0; k < i; k++) {
          const y = 24.5 + i * 3.2 - k * 6.5;
          const p = `M15 ${y}L22 ${y - 6.5}L29 ${y}`;
          s += `<path d="${p}" transform="translate(0 1.2)" fill="none" stroke="${dark}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`;
          s += `<path d="${p}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        return s;
      }
      // Vàng: Thanh Kiếm
      if (i === 3) {
        const blade = "M22 11.2L24.6 15.2V27.2H19.4V15.2Z";
        const guard = "M14.2 26L19.4 27.2H24.6L29.8 26L28.2 29.2H15.8Z";
        const hilt = "M20.6 29.2H23.4V33L22 35.6L20.6 33Z";
        return `<path d="${blade} ${guard} ${hilt}" transform="translate(0 1.3)" fill="${dark}" opacity=".55"/>` +
               `<path d="${blade}" fill="#fff"/>` +
               `<path d="M22 11.2L24.6 15.2V27.2H22Z" fill="rgba(0,0,0,.16)"/>` +
               `<path d="${guard}" fill="#fff"/>` +
               `<path d="${hilt}" fill="#fff"/>` +
               `<line x1="22" y1="14" x2="22" y2="26.5" stroke="${mid}" stroke-width=".9"/>`;
      }
      // Kim Cương: Đầu Sư Tử Băng hình học
      if (i === 4) {
        const lion = "M15 15.5L17.5 12.5L22 14.5L26.5 12.5L29 15.5L30.5 21.5L27 28.5L22 33L17 28.5L13.5 21.5Z";
        return `<path d="${lion}" transform="translate(0 1.3)" fill="${dark}" opacity=".55"/>` +
               `<path d="${lion}" fill="#fff"/>` +
               `<path d="M17 20L20.5 21.5L17.8 22.6ZM27 20L23.5 21.5L26.2 22.6Z" fill="${dark}"/>` +
               `<path d="M20.2 25.2L22 23.8L23.8 25.2L22 27.6Z" fill="${mid}"/>`;
      }
      // Cao Thủ: Đầu Rồng Thần mắt vàng rực
      const dragon = "M14.5 11.5L18.5 16.5L22 14.5L25.5 16.5L29.5 11.5L28 18.5L30.8 21.5L27.5 25.8L25.5 33L22 30.2L18.5 33L16.5 25.8L13.2 21.5L16 18.5Z";
      return `<path d="${dragon}" transform="translate(0 1.3)" fill="${dark}" opacity=".65"/>` +
             `<path d="${dragon}" fill="#fff"/>` +
             `<polygon points="17.2,20.2 20.8,22.2 17.8,23.2" fill="#FF8A96"/>` +
             `<polygon points="26.8,20.2 23.2,22.2 26.2,23.2" fill="#FF8A96"/>` +
             `<path d="M19.5 26.5L22 24.5L24.5 26.5L22 28.2Z" fill="${mid}"/>`;
    }

    function phoenixSymbol(a, b, c, d, e) {
      // Rank 6: Chỉ có Phượng Hoàng Lửa sải cánh, không khung khiên
      const wings = "M22 13.5L18.5 17L10 9.5L1.5 6.5L5.5 15L1.5 16.5L7.5 22.5L4 25L12.5 28L17.5 25.5L18.5 33.5L13 40L18.5 38.5L22 46.5L25.5 38.5L31 40L25.5 33.5L26.5 25.5L31.5 28L40 25L36.5 22.5L42.5 16.5L38.5 15L42.5 6.5L34 9.5L25.5 17Z";
      const crest = "M22 2.5L24.5 8.5L23.2 13.5H20.8L19.5 8.5Z";
      const inner = "M22 16L16.5 19.5L9.5 14.5L13.5 21.5L18.5 22.5L22 37L25.5 22.5L30.5 21.5L34.5 14.5L27.5 19.5Z";
      return `<symbol id="s6" viewBox="0 0 44 48">` +
               `<path d="${crest}" fill="url(#g6)" stroke="${e}" stroke-width="1.1" stroke-linejoin="round"/>` +
               `<path d="${wings}" fill="url(#g6)" stroke="${e}" stroke-width="1.2" stroke-linejoin="round"/>` +
               `<path d="${inner}" fill="${d}" opacity=".92"/>` +
               `<polygon points="22,19 24.4,22.5 22,27.5 19.6,22.5" fill="${c}"/>` +
               `<polygon points="22,9.5 23.3,12.5 22,14.5 20.7,12.5" fill="#fff"/>` +
             `</symbol>`;
    }

    document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${RC.map(([a, b, c, d, e], j) => {
      const i = j + 1;
      const grad = `<linearGradient id="g${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
        `<radialGradient id="ig${i}" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`;
      if (i === 6) return grad + phoenixSymbol(a, b, c, d, e);
      return grad + `<symbol id="s${i}" viewBox="0 0 44 48">` +
          `${armorWings(i, e)}` +
          `<path d="${SH}" fill="url(#g${i})"/>` +
          `<path d="${SH_R}" fill="rgba(0,0,0,.18)"/>` +
          `<path d="${SH}" fill="none" stroke="${i === 5 ? "#FF8A96" : e}" stroke-width="1.3"/>` +
          `<path d="${SH_IN}" fill="url(#ig${i})"/>` +
          `<path d="${SH_IN}" fill="none" stroke="${d}" stroke-width=".9" stroke-opacity=".85"/>` +
          `${emblem(i, e, b)}` +
        `</symbol>`;
    }).join("")}</defs></svg>`);

    const sh = r => `<svg class="sh${r >= 3 ? " g" + r : ""}" viewBox="0 0 44 48" aria-hidden="true"><use href="#s${r}"/></svg>`;
    const EMPTY = `<svg class="sh" viewBox="0 0 44 48" aria-hidden="true"><path d="${SH}" fill="none" stroke="var(--mut)" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 3"/></svg>`;

    // ---- Quản lý Dữ liệu & Trạng thái ----
    const SK = "atomic-rank-v5";
    const LEGACY_SK = "atomic-rank-v4";
    const TK = "atomic-rank-theme";
    const firebaseConfig = {
      apiKey: "AIzaSyBFntSvtaBMoy-XH60ZoL6NSpMMnv8wrro",
      authDomain: "habit-2ae11.firebaseapp.com",
      projectId: "habit-2ae11",
      storageBucket: "habit-2ae11.firebasestorage.app",
      messagingSenderId: "1041846308380",
      appId: "1:1041846308380:web:5b9889dffa1365542419d9"
    };

    const seed = (o, r) => Object.fromEntries(o.map((x, i) => [key(add(today, x)), { rank: r ? r[i] : null }]));

    function defaultData() {
      return {
        habits: [
          {
            id: "a",
            icon: "📚",
            name: "Đọc sách chuyên sâu",
            type: "ranked",
            criteria: ["10 trang", "20 trang", "30 trang", "60 trang", "90 trang", "120+ trang"],
            logs: seed([-1, -2, -3, -4, -5, -6], [3, 2, 4, 1, 3, 5])
          },
          {
            id: "b",
            icon: "💧",
            name: "Uống đủ 2 lít nước",
            type: "simple",
            criteria: ["", "", "", "", "", ""],
            logs: seed([-2, -3, -4, -5, -9, -10, -11, -12])
          },
          {
            id: "c",
            icon: "💪",
            name: "Tập thể dục",
            type: "simple",
            criteria: ["", "", "", "", "", ""],
            logs: seed([0, -1, -2])
          }
        ],
        globalRest: {}
      };
    }

    let localDataExists = false;

    function loadState() {
      try {
        const currentRaw = localStorage.getItem(SK);
        const legacyRaw = currentRaw ? null : localStorage.getItem(LEGACY_SK);
        const raw = currentRaw || legacyRaw;
        if (!raw) return defaultData();
        const parsed = JSON.parse(raw);
        localDataExists = true;
        const loaded = Array.isArray(parsed) ? { habits: parsed, globalRest: {} } : {
          habits: Array.isArray(parsed.habits) ? parsed.habits : [],
          globalRest: parsed.globalRest || {}
        };
        if (legacyRaw) {
          migrateSixRankData(loaded.habits);
          needsStateMigration = true;
        }
        return loaded;
      } catch (e) {
        return defaultData();
      }
    }

    let needsStateMigration = false;

    function migrateSixRankData(habits) {
      habits.forEach(h => {
        if (Array.isArray(h.criteria) && h.criteria.length < 6) {
          h.criteria = [...h.criteria, ...Array(6 - h.criteria.length).fill("")];
        }
      });
    }

    let state = loadState();
    let H = state.habits;
    let globalRest = state.globalRest;
    let firebaseAuthSdk = null;
    let firebaseFirestoreSdk = null;
    let firebaseAuth = null;
    let firestoreDb = null;
    let googleProvider = null;
    let firebaseUser = null;
    let authOriginAllowed = false;
    let cloudSyncReady = false;
    let applyingCloudState = false;
    let stopCloudSnapshot = null;
    let cloudSaveTimer = null;
    let cloudWriteChain = Promise.resolve();
    let lastSyncedState = null;
    const syncClientId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    function stableSerialize(value) {
      if (Array.isArray(value)) return `[${value.map(stableSerialize).join(",")}]`;
      if (value && typeof value === "object") {
        return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stableSerialize(value[k])}`).join(",")}}`;
      }
      return JSON.stringify(value);
    }

    function syncState() {
      return { habits: H, globalRest };
    }

    function setSyncStatus(message, isError = false) {
      const status = $("syncStatus");
      status.textContent = message;
      status.classList.toggle("error", isError);
    }

    function firebaseErrorMessage(error) {
      if (error?.code === "auth/unauthorized-domain") return "Thêm domain hiện tại vào Authentication > Settings > Authorized domains.";
      if (error?.code === "auth/operation-not-allowed" || error?.code === "auth/configuration-not-found") return "Bật Google trong Firebase Console > Authentication > Sign-in method.";
      if (error?.code === "permission-denied" || error?.code === "firestore/permission-denied") return "Firestore từ chối quyền. Kiểm tra Security Rules.";
      return error?.message || "Lỗi Firebase không xác định.";
    }

    function showSyncError(context, error) {
      console.error(context, error);
      setSyncStatus(`${context}: ${firebaseErrorMessage(error)}`, true);
    }

    function updateSyncButton(user) {
      const button = $("syncBtn");
      button.textContent = user ? "☁️ Đăng xuất" : "☁️ Đồng bộ";
      button.title = user ? `Đã đồng bộ: ${user.email || user.displayName || "Google"} (Bấm để đăng xuất)` : "Đăng nhập Google để đồng bộ";
      button.setAttribute("aria-label", button.title);
    }

    async function flushCloudSave(uid = firebaseUser?.uid) {
      if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
      }
      if (!uid || !firebaseUser || firebaseUser.uid !== uid || !cloudSyncReady || !firebaseFirestoreSdk) return false;

      const stateToSave = syncState();
      const signature = stableSerialize(stateToSave);
      if (signature === lastSyncedState) return true;

      const ref = firebaseFirestoreSdk.doc(firestoreDb, "users", uid);
      const payload = {
        ...stateToSave,
        writerId: syncClientId,
        updatedAt: firebaseFirestoreSdk.serverTimestamp()
      };
      const write = cloudWriteChain.catch(() => {}).then(() => firebaseFirestoreSdk.setDoc(ref, payload));
      cloudWriteChain = write;

      try {
        await write;
        lastSyncedState = signature;
        if (firebaseUser?.uid === uid) setSyncStatus("");
        return true;
      } catch (error) {
        showSyncError("Không thể lưu lên Firestore", error);
        return false;
      }
    }

    function scheduleCloudSave() {
      if (!firebaseUser || !cloudSyncReady || applyingCloudState || !firebaseFirestoreSdk) return;
      if (stableSerialize(syncState()) === lastSyncedState) return;
      if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
      setSyncStatus("Đang đồng bộ…");
      const uid = firebaseUser.uid;
      cloudSaveTimer = setTimeout(() => { void flushCloudSave(uid); }, 600);
    }

    function saveLocalState() {
      try {
        localStorage.setItem(SK, JSON.stringify(syncState()));
        localDataExists = true;
      } catch (error) {
        showSyncError("Không thể lưu dữ liệu trên thiết bị", error);
      }
    }

    function save() {
      saveLocalState();
      scheduleCloudSave();
    }

    async function receiveCloudSnapshot(snapshot, user) {
      if (firebaseUser?.uid !== user.uid) return;
      try {
        if (!snapshot.exists()) {
          cloudSyncReady = true;
          lastSyncedState = null;
          setSyncStatus("Đang tải dữ liệu lên Firebase…");
          scheduleCloudSave();
          return;
        }

        const data = snapshot.data();
        if (!Array.isArray(data.habits)) throw new Error("Dữ liệu users/{uid} không chứa danh sách habits hợp lệ.");
        const remoteState = {
          habits: data.habits,
          globalRest: data.globalRest && typeof data.globalRest === "object" && !Array.isArray(data.globalRest) ? data.globalRest : {}
        };
        const remoteSignature = stableSerialize(remoteState);
        const localSignature = stableSerialize(syncState());
        const firstSnapshot = !cloudSyncReady;
        if (firstSnapshot && localDataExists && remoteSignature !== localSignature) {
          const useCloudData = window.confirm(
            "Tài khoản Firebase đã có dữ liệu khác với thiết bị này.\n\nOK: dùng dữ liệu Firebase, thay dữ liệu trên thiết bị.\nHủy: giữ dữ liệu trên thiết bị và tải lên Firebase, thay dữ liệu trên tài khoản."
          );
          if (!useCloudData) {
            cloudSyncReady = true;
            lastSyncedState = remoteSignature;
            setSyncStatus("Đang giữ dữ liệu trên thiết bị và tải lên Firebase…");
            scheduleCloudSave();
            return;
          }
        }
        cloudSyncReady = true;
        lastSyncedState = remoteSignature;

        if ((firstSnapshot || data.writerId !== syncClientId) && remoteSignature !== localSignature) {
          applyingCloudState = true;
          try {
            H = remoteState.habits;
            globalRest = remoteState.globalRest;
            saveLocalState();
            render();
          } finally {
            applyingCloudState = false;
          }
          toast(firstSnapshot ? "Đã tải dữ liệu từ Firebase" : "Đã cập nhật từ thiết bị khác");
        }
        setSyncStatus("");
      } catch (error) {
        cloudSyncReady = false;
        showSyncError("Không thể đọc dữ liệu Firestore", error);
      }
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

    async function initializeFirebase() {
      const button = $("syncBtn");
      try {
        const version = "13.4.0";
        const [appSdk, authSdk, firestoreSdk] = await Promise.all([
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
          import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
        ]);
        firebaseAuthSdk = authSdk;
        firebaseFirestoreSdk = firestoreSdk;
        const app = appSdk.initializeApp(firebaseConfig);
        firebaseAuth = authSdk.getAuth(app);
        firestoreDb = firestoreSdk.getFirestore(app);
        googleProvider = new authSdk.GoogleAuthProvider();
        googleProvider.setCustomParameters({ prompt: "select_account" });
        authOriginAllowed = location.protocol === "https:" || (location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname));
        button.disabled = !authOriginAllowed;
        authSdk.onAuthStateChanged(firebaseAuth, handleAuthStateChange, error => {
          showSyncError("Lỗi xác thực Firebase", error);
        });
      } catch (error) {
        button.disabled = true;
        updateSyncButton(null);
        setSyncStatus("");
      }
    }
    if (needsStateMigration) save();

    // ---- Theme Sáng / Tối ----
    function applyTheme(t) {
      if (t === "light" || t === "dark") {
        document.documentElement.setAttribute("data-theme", t);
        $("themeBtn").textContent = t === "dark" ? "☀️" : "🌙";
      } else {
        document.documentElement.removeAttribute("data-theme");
        $("themeBtn").textContent = "🌓";
      }
    }

    let curTheme = localStorage.getItem(TK) || "auto";
    applyTheme(curTheme);

    $("themeBtn").onclick = () => {
      curTheme = curTheme === "auto" ? "dark" : curTheme === "dark" ? "light" : "auto";
      localStorage.setItem(TK, curTheme);
      applyTheme(curTheme);
      toast(curTheme === "dark" ? "Giao diện Tối" : curTheme === "light" ? "Giao diện Sáng" : "Theo giao diện hệ thống");
    };

    $("syncBtn").onclick = async () => {
      const button = $("syncBtn");
      if (!firebaseAuthSdk || !firebaseAuth) return;
      if (firebaseUser && !window.confirm("Bạn có chắc muốn đăng xuất không?")) return;
      button.disabled = true;
      try {
        if (firebaseUser) {
          if (cloudSyncReady && !await flushCloudSave(firebaseUser.uid)) return;
          await firebaseAuthSdk.signOut(firebaseAuth);
        } else {
          await firebaseAuthSdk.signInWithPopup(firebaseAuth, googleProvider);
        }
      } catch (error) {
        showSyncError(firebaseUser ? "Không thể đăng xuất" : "Đăng nhập Google thất bại", error);
        toast("Không thể kết nối Firebase");
      } finally {
        button.disabled = false;
      }
    };

    // ---- Tính Streak hỗ trợ Freeze / Rest Mode ----
    function isFrozen(h, k) {
      return !!(h.logs[k]?.frozen || globalRest[k]);
    }

    function isDone(h, k) {
      return !!(h.logs[k] && !h.logs[k].frozen);
    }

    function calc(h) {
      let cur = 0;
      let c = new Date(today);

      if (!isDone(h, tk) && !isFrozen(h, tk)) {
        c = add(c, -1);
      }

      let guard = 0;
      while (guard++ < 3650) {
        const k = key(c);
        if (isDone(h, k)) {
          cur++;
          c = add(c, -1);
        } else if (isFrozen(h, k)) {
          c = add(c, -1);
        } else {
          break;
        }
      }

      const allKeys = Array.from(new Set([...Object.keys(h.logs), ...Object.keys(globalRest)])).sort();
      let best = 0;
      if (allKeys.length) {
        let d = new Date(allKeys[0] + "T00:00:00");
        let run = 0;
        while (d <= today) {
          const k = key(d);
          if (isDone(h, k)) {
            run++;
            if (run > best) best = run;
          } else if (!isFrozen(h, k)) {
            run = 0;
          }
          d = add(d, 1);
        }
      }

      const hasHistory = Object.keys(h.logs).some(k => k < yk && isDone(h, k));
      const missed = !isDone(h, yk) && !isFrozen(h, yk) && !isDone(h, tk) && !isFrozen(h, tk) && hasHistory;
      return { cur, best, missed };
    }

    let last = null;
    let armed = null;
    let tab = "today";
    let onlyTodo = false;
    const hmSel = Object.create(null);
    const wkSel = Object.create(null);
    const wkPos = Object.create(null);
    let nt = "simple";
    let ni = "✨";
    let editingId = null;
    let editIcon = "✨";
    let editType = "simple";

    // ---- Hệ thống 17 Danh Hiệu × 3 Bậc (51 Cấp) & Binh Lực ----
    const TIER_STYLES = [
      { color: "#C77B32", dark: "#6E3514", mark: "chevron" },
      { color: "#BCCAD8", dark: "#52657A", mark: "double" },
      { color: "#F7B801", dark: "#8F5B00", mark: "star" },
      { color: "#00B4D8", dark: "#004E7C", mark: "sword" },
      { color: "#E6192E", dark: "#6B000D", mark: "tiger" },
      { color: "#8B5CF6", dark: "#4C1D95", mark: "wings" },
      { color: "#FFD700", dark: "#8A5A00", mark: "crown" }
    ];

    let crestSequence = 0;
    function tierCrestSvg(tier) {
      const tierIdx = Math.max(0, Math.min(TIER_STYLES.length - 1, Number(tier) || 0));
      const style = TIER_STYLES[tierIdx];
      const uid = `career_crest_${tierIdx}_${++crestSequence}`;
      const core = {
        chevron: '<path d="M12 19L22 27L32 19L29 25L22 31L15 25Z"/>',
        double: '<path d="M12 17L22 24L32 17L29 23L22 28L15 23Z"/><path d="M14 26L22 32L30 26L27 31L22 35L17 31Z"/>',
        star: '<path d="M22 12L25 19L33 20L27 25L29 33L22 29L15 33L17 25L11 20L19 19Z"/>',
        sword: '<path d="M22 11L27 18L25 27H19L17 18Z"/><path d="M14 27L19 26H25L30 27L28 30H16Z"/><path d="M20 30H24V36L22 39L20 36Z"/>',
        tiger: '<path d="M13 16L18 19L22 16L26 19L31 16L29 23L31 27L27 29L25 35L22 32L19 35L17 29L13 27L15 23Z"/><path d="M17 23L21 25L18 26Z"/><path d="M27 23L23 25L26 26Z"/>',
        wings: '<path d="M12 16L19 20L22 17L25 20L32 16L29 25L24 28L22 25L20 28L15 25Z"/><path d="M22 11L24 15L22 18L20 15Z"/>',
        crown: '<path d="M12 18L18 23L22 14L26 23L32 18L29 29H15Z"/><path d="M16 31H28V35H16Z"/><circle cx="22" cy="21" r="2"/>'
      }[style.mark];
      const wings = tierIdx >= 2
        ? `<path d="M12 18L4 13L7 22L3 25L13 27M32 18L40 13L37 22L41 25L31 27" fill="none" stroke="${style.dark}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
        : "";
      const crown = tierIdx >= 4
        ? '<path d="M16 12L18 7L22 11L26 7L28 12Z" fill="#FFF2A6" stroke="#8A5A00" stroke-width=".8"/>'
        : "";
      return `<svg viewBox="0 0 44 48" aria-hidden="true" style="filter:drop-shadow(0 3px 4px ${style.dark}66)">
        <defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="${style.color}"/><stop offset="1" stop-color="${style.dark}"/></linearGradient></defs>
        ${wings}
        <path d="M22 3L38 10V23C38 33 31 40 22 45C13 40 6 33 6 23V10Z" fill="url(#${uid})" stroke="${style.dark}" stroke-width="1.5"/>
        <path d="M22 6L35 12V23C35 31 29 37 22 41C15 37 9 31 9 23V12Z" fill="none" stroke="#fff" stroke-opacity=".72" stroke-width="1"/>
        ${crown}
        <g fill="#fff" stroke="${style.dark}" stroke-width=".45" stroke-linejoin="round">${core}</g>
      </svg>`;
    }

    const MILITARY_TITLES = [
      { name: "Tân Binh", xps: [0, 100, 230] },
      { name: "Binh Nhì", xps: [390, 590, 830] },
      { name: "Binh Nhất", xps: [1110, 1440, 1820] },
      { name: "Hạ Sĩ", xps: [2250, 2750, 3320] },
      { name: "Thượng Sĩ", xps: [3960, 4680, 5480] },
      { name: "Thiếu Úy", xps: [6360, 7360, 8480] },
      { name: "Trung Úy", xps: [9720, 11120, 12680] },
      { name: "Thượng Úy", xps: [14400, 16300, 18400] },
      { name: "Thiếu Tướng", xps: [20700, 23300, 26200] },
      { name: "Trung Tướng", xps: [29400, 33000, 37000] },
      { name: "Thượng Tướng", xps: [41400, 46300, 51700] },
      { name: "Đại Tướng", xps: [57600, 64100, 71200] },
      { name: "Đô Đốc", xps: [78900, 87400, 96700] },
      { name: "Đại Nguyên Soái", xps: [106800, 118000, 130400] },
      { name: "Quốc Công", xps: [144000, 159000, 175500] },
      { name: "Thân Vương", xps: [193500, 213500, 235500] },
      { name: "Chí Tôn", xps: [259500, 286500, 316500] }
    ];

    const LEVELS = MILITARY_TITLES.flatMap((t, titleIdx) => {
      const tier = titleIdx < 3 ? 0 : titleIdx < 5 ? 1 : titleIdx < 8 ? 2 :
        titleIdx < 12 ? 3 : titleIdx < 14 ? 4 : titleIdx < 16 ? 5 : 6;
      return t.xps.map((xp, i) => ({
        xp,
        title: t.name,
        tier,
        sub: i + 1,
        color: TIER_STYLES[tier].color,
        full: `${t.name} · Bậc ${i + 1}/3`
      }));
    });

    const RANK_XP = [10, 16, 25, 38, 55, 80];

    function getMilitaryCareer(xp) {
      let idx = 0;
      for (let i = 0; i < LEVELS.length; i++) {
        if (xp >= LEVELS[i].xp) idx = i;
        else break;
      }

      if (idx === LEVELS.length - 1 && xp >= LEVELS[idx].xp + 35000) {
        const extra = Math.floor((xp - LEVELS[idx].xp) / 35000);
        const minXp = LEVELS[idx].xp + extra * 35000;
        return {
          lv: idx + 1 + extra,
          title: LEVELS[idx].title,
          tier: LEVELS[idx].tier,
          sub: 3,
          color: LEVELS[idx].color,
          full: `${LEVELS[idx].title} (+${extra})`,
          minXp,
          nextXp: minXp + 35000,
          nextLabel: `Cấp ${idx + 2 + extra}`
        };
      }

      const cur = LEVELS[idx];
      const next = LEVELS[idx + 1] || { xp: cur.xp + 35000, title: cur.title, tier: cur.tier, sub: 3 };
      const isPromotion = next.title !== cur.title;
      return {
        lv: idx + 1,
        title: cur.title,
        tier: cur.tier,
        sub: cur.sub,
        color: cur.color,
        full: cur.full,
        minXp: cur.xp,
        nextXp: next.xp,
        nextLabel: isPromotion ? `Thăng chức ${next.title}` : `Cấp ${idx + 2} (Bậc ${next.sub}/3)`
      };
    }

    function habitStartKey(h) {
      const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
      const firstLog = Object.keys(h.logs || {}).sort()[0];
      return (validDate(h.startDate) && h.startDate) ||
        (validDate(h.createdAt) && h.createdAt) ||
        firstLog ||
        tk;
    }

    function calcCareer() {
      if (!H.length) return { xp: 0, hp: 100, wounded: false, info: getMilitaryCareer(0) };

      let minKey = tk;
      const habitStarts = new Map();
      H.forEach(h => {
        const startKey = habitStartKey(h);
        habitStarts.set(h.id, startKey);
        if (startKey < minKey) minKey = startKey;
      });
      Object.keys(globalRest).forEach(k => { if (k < minKey) minKey = k; });

      let xp = 0;
      let hp = 100;
      let zeroDays = 0;
      const streaks = Object.fromEntries(H.map(h => [h.id, 0]));

      let d = new Date(minKey + "T00:00:00");
      while (d <= today) {
        const k = key(d);
        const isPast = k < tk;
        let active = 0, doneCount = 0, gain = 0, loss = 0, hpDelta = 0;

        H.forEach(h => {
          if (k < habitStarts.get(h.id)) return;
          const done = isDone(h, k);
          if (isFrozen(h, k) && !done) return;
          active++;

          if (done) {
            doneCount++;
            streaks[h.id]++;
            const r = h.type === "ranked" ? (h.logs[k].rank || 1) : 1;
            gain += h.type === "ranked" ? (RANK_XP[r - 1] || 10) : 10;
          } else if (isPast) {
            hpDelta -= 20;
            loss += 15 + (streaks[h.id] >= 7 ? 30 : 0);
            streaks[h.id] = 0;
          }
        });

        if (active > 0 && doneCount === active) {
          gain += 15;
          hpDelta += 10;
        }

        if (hp === 0) gain = Math.floor(gain * 0.5);

        xp = Math.max(0, xp + gain - loss);
        hp = Math.max(0, Math.min(100, hp + hpDelta));

        if (isPast && active > 0) {
          if (hp === 0 && doneCount === 0) {
            if (++zeroDays >= 2) {
              const cur = getMilitaryCareer(xp);
              if (cur.lv > 1) {
                xp = cur.lv - 2 < LEVELS.length ? LEVELS[cur.lv - 2].xp : cur.minXp - 35000;
              }
              zeroDays = 0;
            }
          } else if (doneCount > 0) {
            zeroDays = 0;
          }
        }
        d = add(d, 1);
      }

      return { xp, hp, wounded: hp === 0, info: getMilitaryCareer(xp) };
    }

    const bestRank = h => Math.max(0, ...Object.values(h.logs).map(l => (!l.frozen && l.rank) ? l.rank : 0));

    // ---- Toast & Hiệu ứng ----
    let tt;
    function toast(m, actionLabel, onAction, duration = 2500) {
      const t = $("toast");
      t.replaceChildren(document.createTextNode(m));
      t.classList.remove("has-action");
      if (actionLabel && onAction) {
        const action = document.createElement("button");
        action.className = "toast-action";
        action.textContent = actionLabel;
        action.onclick = () => {
          clearTimeout(tt);
          t.classList.remove("on", "has-action");
          onAction();
        };
        t.append(action);
        t.classList.add("has-action");
      }
      t.classList.add("on");
      clearTimeout(tt);
      tt = setTimeout(() => t.classList.remove("on", "has-action"), duration);
    }

    function burst(r, col) {
      if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      for (let i = 0; i < 12; i++) {
        const p = document.createElement("i");
        const a = (i / 12) * Math.PI * 2;
        const d = 36 + Math.random() * 30;
        p.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:6.5px;height:6.5px;border-radius:50%;background:${i % 3 ? col : "#FFD23F"};pointer-events:none;z-index:40`;
        document.body.appendChild(p);
        p.animate([
          { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
          { transform: `translate(${Math.cos(a) * d - 3}px,${Math.sin(a) * d - 3}px) scale(0)`, opacity: 0 }
        ], { duration: 600, easing: "ease-out" }).onfinish = () => p.remove();
      }
    }

    // ---- Render Thẻ Thói Quen Hôm Nay (Compact) ----
    function card(h) {
      const s = calc(h);
      const rk = h.type === "ranked";
      const tdDone = isDone(h, tk);
      const tdFrz = isFrozen(h, tk);
      const crit = Array.isArray(h.criteria) ? h.criteria : ["", "", "", "", "", ""];

      const cells = week.map((d, i) => {
        const k = key(d);
        const done = isDone(h, k);
        const frz = isFrozen(h, k) && !done;
        const ed = k <= tk;
        const missedYest = k === yk && s.missed;
        const cls = [
          "day",
          done && "on",
          frz && "frz",
          ed && "ed",
          k === tk && "now",
          missedYest && "missed-yest",
          last === h.id + k && "pop"
        ].filter(Boolean).join(" ");

        const dotInner = done ? (rk ? sh(h.logs[k].rank) : "✓") : (frz ? "❄️" : "");
        return `<button class="${cls}" data-h="${h.id}" data-k="${k}" ${ed ? "" : "disabled"} aria-label="${DAYS[i]} ngày ${d.getDate()}${missedYest ? " (hôm qua bỏ lỡ)" : ""}" title="${missedYest ? "Hôm qua bạn bỏ lỡ — làm lại hôm nay để giữ đà!" : `${DAYS[i]} (${d.getDate()}/${d.getMonth() + 1})`}">
          <span class="dot${rk && done ? " s" : ""}">${dotInner}</span>
          <span class="dn">${DAYS[i]}</span>
        </button>`;
      }).join("");

      let weekEditor = "";
      const wkK = wkSel[h.id];
      if (rk && wkK) {
        const wkDone = isDone(h, wkK);
        const wkLabel = `${wkK.slice(8, 10)}/${wkK.slice(5, 7)}/${wkK.slice(0, 4)}`;
        const pos = wkPos[h.id];
        const posStyle = pos ? `left:${pos.left}px;top:${pos.top}px` : "";
        weekEditor = `<div class="week-rank-popup" style="${posStyle}">
          <div class="tray-hdr">
            <span>Rank ngày ${wkLabel}${wkDone ? `: <b>${RANKS[h.logs[wkK].rank - 1]}</b>` : ""}</span>
          </div>
          <div class="rank-list">${RANKS.map((r, i) => {
            const on = wkDone && h.logs[wkK].rank === i + 1;
            return `<button class="rk${on ? " on" : ""}" data-h="${h.id}" data-wkrank="${wkK}:${i + 1}">
              ${sh(i + 1)}
              <span>${r}</span>
            </button>`;
          }).join("")}</div>
          ${wkDone ? `<button class="mbtn" data-h="${h.id}" data-wkclear="1" style="justify-content:center;width:100%;margin-top:8px;border:1px solid var(--line)">Bỏ đánh dấu</button>` : ""}
        </div>`;
      }

      const todayLog = h.logs[tk];
      const activeRank = (todayLog && !todayLog.frozen) ? todayLog.rank : 0;
      const activeCrit = activeRank && crit[activeRank - 1] ? crit[activeRank - 1] : "";

      const act = rk
        ? `<details class="rank-menu">
             <summary class="big sq" aria-label="Chọn Rank hôm nay">${tdDone ? sh(h.logs[tk].rank) : EMPTY}</summary>
             <div class="habit-menu-items rank-popup">
               <div class="tray-hdr">
                 <span>Rank hôm nay${activeRank ? `: <b>${RANKS[activeRank - 1]}</b>` : ""}</span>
                 <span class="tray-crit">${activeCrit}</span>
               </div>
               <div class="rank-list">
                 ${RANKS.map((r, i) => `
                   <button class="rk${tdDone && h.logs[tk].rank === i + 1 ? " on" : ""}" data-h="${h.id}" data-r="${i + 1}">
                     ${sh(i + 1)}
                     <span>${r}</span>
                   </button>
                 `).join("")}
               </div>
               ${tdDone ? `<button class="mbtn" data-h="${h.id}" data-clear="1" style="justify-content:center;margin-top:8px;border:1px solid var(--line)">Bỏ đánh dấu</button>` : ""}
             </div>
           </details>`
        : `<button class="big${tdDone ? " on" : ""}" data-h="${h.id}" data-big="1" aria-pressed="${tdDone}" aria-label="Hoàn thành hôm nay">✓</button>`;

      const bd = s.cur >= 100 ? "💎100" : s.cur >= 30 ? "🏅30" : s.cur >= 7 ? "⭐7" : "";
      const flCls = tdFrz && !tdDone ? "fl frz" : (s.cur ? "fl lit" : "fl");
      const flIcon = tdFrz && !tdDone ? "❄️" : "🔥";

      return `<section class="card habit-card${tdDone ? " done" : (tdFrz ? " frozen" : "")}" data-habit-id="${h.id}">
        <div class="top">
          <div class="ico drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">${h.icon || "✨"}</div>
          <div class="meta drag-handle" data-drag-handle="1" title="Nhấn giữ để đổi vị trí">
            <div class="name-row">
              <div class="name">${h.name}</div>
              <span class="${flCls}" title="Chuỗi hiện tại · Kỷ lục ${s.best}"><span>${flIcon}</span>${s.cur}</span>
              ${bd ? `<span class="badge">${bd}</span>` : ""}
            </div>
          </div>
          <div class="card-controls">
            ${act}
            <details class="habit-menu"${armed === h.id ? " open" : ""}>
              <summary aria-label="Thao tác thói quen" title="Thao tác">⋮</summary>
              <div class="habit-menu-items">
                <button class="mbtn${h.logs[tk]?.frozen ? " on" : ""}" data-h="${h.id}" data-frz="1" title="Đóng băng chuỗi hôm nay">❄️ ${h.logs[tk]?.frozen ? "Bỏ nghỉ" : "Tạm nghỉ"}</button>
                <button class="mbtn" data-h="${h.id}" data-edit="1" title="Chỉnh sửa thói quen">✏️ Sửa</button>
                <button class="mbtn${armed === h.id ? " arm" : ""}" data-h="${h.id}" data-del="1">${armed === h.id ? "Xóa?" : "Xóa"}</button>
              </div>
            </details>
          </div>
        </div>
        <div class="week">${cells}</div>
        ${weekEditor}
      </section>`;
    }

    // ---- Render Tab Thống Kê & Heatmap ----
    function renderStats() {
      const start = add(week[0], -28);
      $("stats").innerHTML = H.length ? H.map(h => {
        const rk = h.type === "ranked";
        const s = calc(h);
        const doneCount = Object.keys(h.logs).filter(k => isDone(h, k)).length;
        const br = bestRank(h);
        const selK = hmSel[h.id];
        let n30 = 0;
        let cells = "";

        for (let i = 0; i < 30; i++) {
          if (isDone(h, key(add(today, -i)))) n30++;
        }

        for (let i = 0; i < 35; i++) {
          const d = add(start, i);
          const k = key(d);
          const done = isDone(h, k);
          const frz = isFrozen(h, k) && !done;
          const isSel = selK === k;
          if (k > tk) {
            cells += '<button class="f" disabled></button>';
          } else {
            const rVal = done && rk ? h.logs[k].rank : 0;
            const col = done ? (rk ? `var(--r${rVal})` : "var(--ok)") : "";
            const cls = [done && "on", rVal && "rk-cell", frz && "frz", isSel && "sel-hm"].filter(Boolean).join(" ");
            const inner = rVal
              ? `<span class="hm-d">${d.getDate()}</span>${sh(rVal)}`
              : d.getDate();
            cells += `<button class="${cls}" data-h="${h.id}" data-hmk="${k}" style="--c:${col}" title="${k}">${inner}</button>`;
          }
        }

        let editor = "";
        if (selK) {
          const done = isDone(h, selK);
          const frz = isFrozen(h, selK) && !done;
          const labelDate = `${selK.slice(8, 10)}/${selK.slice(5, 7)}/${selK.slice(0, 4)}`;
          const statusTxt = done
            ? (rk ? `Đạt Rank ${RANKS[h.logs[selK].rank - 1]}` : "Đã hoàn thành")
            : (frz ? "Đang đóng băng (❄️)" : "Chưa hoàn thành");

          editor = `<div class="hm-editor">
            <div><b>Ngày ${labelDate}:</b> <span class="lbl">${statusTxt}</span></div>
            <div style="display:flex;gap:4px">
              ${!rk ? `<button class="opt${done ? " on" : ""}" data-h="${h.id}" data-hmtoggle="${selK}">${done ? "Bỏ tick" : "✓ Tick bù"}</button>` : ""}
              <button class="opt${h.logs[selK]?.frozen ? " on" : ""}" data-h="${h.id}" data-hmfrz="${selK}">❄️ Nghỉ</button>
              <button class="mbtn" data-h="${h.id}" data-hmclose="1">✕</button>
            </div>
            ${rk ? `<div class="hm-ranks">${RANKS.map((r, i) => {
              const on = done && h.logs[selK].rank === i + 1;
              return `<button class="opt${on ? " on" : ""}" data-h="${h.id}" data-hmrank="${selK}:${i + 1}">${r}</button>`;
            }).join("")}</div>` : ""}
          </div>`;
        }

        return `<section class="card" style="padding:12px 13px;margin-bottom:10px">
          <div class="top" style="margin-bottom:4px">
            <div class="ico" style="width:38px;height:38px">${h.icon || "✨"}</div>
            <div class="meta">
              <div class="name">${h.name}</div>
              <div class="lbl">Chạm ô ngày bên dưới để xem hoặc tick bù</div>
            </div>
          </div>
          <div class="stats-layout">
            <div class="heat">${DAYS.map(d => `<span class="dn" style="text-align:center">${d}</span>`).join("")}${cells}</div>
            <div class="stat">
              <div><b>${Math.round((n30 / 30) * 100)}%</b>30 ngày</div>
              <div><b>${doneCount}</b>Tổng ngày</div>
              <div><b>${s.best}</b>Kỷ lục</div>
              ${rk && br ? `<div>${sh(br)}Cao nhất</div>` : ""}
            </div>
          </div>
          ${editor}
        </section>`;
      }).join("") : '<p class="hint">Chưa có dữ liệu thống kê.</p>';
    }

    // ---- Render Toàn Bộ Giao Diện ----
    function render() {
      const n = H.length;
      const d = H.filter(h => isDone(h, tk)).length;
      const frzCount = H.filter(h => !isDone(h, tk) && isFrozen(h, tk)).length;
      const { xp: x, hp, wounded, info } = calcCareer();
      const hr = new Date().getHours();

      $("date").textContent = today.toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
      $("hi").textContent = hr < 11 ? "Chào buổi sáng" : hr < 18 ? "Chào buổi chiều" : "Chào buổi tối";
      $("xpSummary").textContent = `Cấp ${info.lv} · ${info.title}`;

      const gFrz = !!globalRest[tk];
      $("globalFreezeBtn").classList.toggle("on", gFrz);
      $("globalFreezeTxt").textContent = gFrz ? "Đang nghỉ" : "Nghỉ hôm nay";

      const C = 2 * Math.PI * 22;
      const activeTotal = Math.max(0, n - frzCount);
      const ratio = activeTotal ? Math.min(1, d / activeTotal) : (n ? 1 : 0);
      const pct = Math.min(100, Math.round(((x - info.minXp) / (info.nextXp - info.minXp)) * 100));
      const hpCol = hp > 50 ? "var(--ok)" : hp > 20 ? "var(--r3)" : "var(--r5)";

      let heroTitle = "Thêm thói quen đầu tiên";
      if (n) {
        if (gFrz || (frzCount === n && d === 0)) heroTitle = "Ngày nghỉ ngơi. Chuỗi được bảo lưu!";
        else if (d >= activeTotal) heroTitle = "Xong hết hôm nay. Giữ vững chuỗi nhé!";
        else heroTitle = `Còn ${activeTotal - d} việc nhỏ hôm nay`;
      }

      $("hero").innerHTML = `
        <div class="career-box" style="--tier-c:${info.color}">
          <div class="career-head">
            <div class="career-crest">${tierCrestSvg(info.tier)}</div>
            <div class="career-ident">
              <div class="career-title">${info.title} · Bậc ${info.sub}/3</div>
              <div class="career-level">CẤP ${info.lv} · QUÂN CÔNG</div>
            </div>
            <span class="hp-pill" style="--hpc:${hpCol}">❤️ ${hp}/100${wounded ? " · Trọng thương" : ""}</span>
          </div>
          <div class="career-progress">
            <div class="career-bar-labels"><span>Tiến độ thăng cấp</span><b>${pct}%</b></div>
            <div class="bar" title="Quân công thăng cấp"><i style="width:${pct}%;background:var(--tier-c)"></i></div>
            <div class="career-bar-labels"><span>Binh lực</span><b>${hp}/100</b></div>
            <div class="bar"><i style="width:${hp}%;background:${hpCol}"></i></div>
            <div class="career-next">${x}/${info.nextXp} XP · ${info.nextLabel}</div>
          </div>
          <div class="career-today">
            <div class="ring">
              <svg viewBox="0 0 52 52">
                <circle class="t" cx="26" cy="26" r="22"/>
                <circle class="p" cx="26" cy="26" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ratio)}"/>
              </svg>
              <b>${d}/${activeTotal}</b>
            </div>
            <div class="career-today-copy">
              <div class="hl">${heroTitle}</div>
              <div class="lbl">${frzCount ? `❄️ ${frzCount} thói quen đang nghỉ` : "Quân vụ hôm nay"}</div>
            </div>
          </div>
        </div>`;

      const todoBtn = $("todoFilterBtn");
      todoBtn.hidden = tab !== "today" || n === 0;
      todoBtn.classList.toggle("on", onlyTodo);
      const remainCount = H.filter(h => !isDone(h, tk) && !isFrozen(h, tk)).length;
      todoBtn.textContent = onlyTodo ? `Chưa xong (${remainCount})` : "Chưa xong";

      const visibleHabits = onlyTodo ? H.filter(h => !isDone(h, tk) && !isFrozen(h, tk)) : H;
      $("list").innerHTML = n
        ? (visibleHabits.length ? visibleHabits.map(h => card(h)).join("") : '<p class="hint">Tuyệt vời! Bạn đã xong hết các thói quen hôm nay 🎉</p>')
        : '<p class="hint">Chưa có thói quen nào. Bấm nút bên dưới để tạo mới.</p>';
      $("list").hidden = tab !== "today";
      $("stats").hidden = tab !== "stats";
      $("listHint").hidden = tab !== "today" || n === 0;

      document.querySelectorAll(".tab").forEach(b => {
        const on = b.dataset.tab === tab;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on);
      });

      if (tab === "stats") renderStats();
      last = null;
      saveLocalState();
    }

    // ---- Logic Ghi Log & Hiệu Ứng ----
    function setLog(h, k, rank) {
      const l = h.logs[k];
      if (l && !l.frozen && (h.type === "simple" || l.rank === rank)) {
        delete h.logs[k];
        scheduleCloudSave();
        return false;
      }
      h.logs[k] = { rank: h.type === "ranked" ? rank : null, frozen: false };
      scheduleCloudSave();
      return true;
    }

    function celebrate(h, k, rect, pb, pc, prevInfo) {
      const l = h.logs[k];
      const s = calc(h);
      const rk = h.type === "ranked";
      const career = calcCareer();
      const curInfo = career.info;
      burst(rect, rk ? `var(--r${l.rank})` : "#12A37F");
      if (prevInfo && curInfo.lv > prevInfo.lv) {
        const promoted = curInfo.title !== prevInfo.title;
        showPromotion(curInfo, promoted, career.xp);
      } else if (rk && l.rank > pb && pb > 0) {
        toast(`Lập chiến công: ${RANKS[l.rank - 1]}!`);
      } else if ([7, 30, 100].includes(s.cur) && s.cur > pc) {
        toast(`${s.cur} ngày liên tiếp! Mở khóa mốc ${s.cur} ngày 🔥`);
      } else if (k === tk && H.length && H.every(x => isDone(x, tk) || isFrozen(x, tk))) {
        toast("Hoàn thành tất cả quân vụ hôm nay 🎉");
      }
    }

    function showPromotion(info, promoted, xp) {
      $("promoTag").textContent = promoted ? "PHONG CHỨC" : "THĂNG CẤP";
      $("promoModal").style.setProperty("--tier-c", info.color);
      $("promoEmblem").innerHTML = tierCrestSvg(info.tier);
      $("promoTitle").textContent = info.full;
      $("promoSub").textContent = `Cấp ${info.lv} · ${xp.toLocaleString("vi-VN")} / ${info.nextXp.toLocaleString("vi-VN")} XP`;
      $("promoModal").hidden = false;
      updateModalScrollLock();
      if (navigator.vibrate) navigator.vibrate([120, 50, 180]);
      requestAnimationFrame(() => $("closePromo").focus());
    }

    function closePromotion() {
      $("promoModal").hidden = true;
      updateModalScrollLock();
    }

    $("closePromo").onclick = closePromotion;
    $("promoModal").addEventListener("click", e => {
      if (e.target === $("promoModal")) closePromotion();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && !$("promoModal").hidden) closePromotion();
    });

    // ---- Kéo thả thói quen (Drag & Drop) ----
    let dragState = null;

    $("list").addEventListener("pointerdown", e => {
      if (onlyTodo) return;
      const handle = e.target.closest("[data-drag-handle]");
      const card = handle?.closest(".habit-card");
      if (!card || e.target.closest("button") || e.target.closest("details")) return;
      if (!e.isPrimary || e.button !== 0) return;

      const rect = card.getBoundingClientRect();
      const state = {
        card,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        rect,
        isDragging: false,
        offsetY: e.clientY - rect.top,
        deltaY: 0,
        timer: null
      };

      state.timer = setTimeout(() => {
        if (dragState !== state) return;
        state.isDragging = true;
        startDrag();
      }, 200);

      dragState = state;
    });

    document.addEventListener("pointermove", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;

      if (!dragState.isDragging) {
        if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 8) {
          clearTimeout(dragState.timer);
          dragState = null;
        }
        return;
      }

      e.preventDefault();
      dragState.deltaY = e.clientY - dragState.startY;
      dragState.card.style.transform = `scale(1.02) translateY(${dragState.deltaY}px)`;

      const ph = document.getElementById("drag-placeholder");
      if (!ph) return;

      const cardCenterY = dragState.rect.top + dragState.deltaY + dragState.rect.height / 2;
      const cards = Array.from($("list").querySelectorAll(".habit-card:not(.is-dragging)"));
      let target = null;
      let after = false;

      for (const c of cards) {
        const cRect = c.getBoundingClientRect();
        const cCenter = cRect.top + cRect.height / 2;
        if (cardCenterY > cCenter) {
          target = c;
          after = true;
        } else {
          if (!target) {
            target = c;
            after = false;
          }
          break;
        }
      }

      if (!target && cards.length) {
        target = cards[cards.length - 1];
        after = true;
      }

      if (target) {
        if (after) target.after(ph);
        else target.before(ph);
      }
    });

    function startDrag() {
      const { card, rect } = dragState;
      const ph = document.createElement("div");
      ph.id = "drag-placeholder";
      ph.style.height = `${rect.height}px`;
      ph.style.marginBottom = getComputedStyle(card).marginBottom;
      ph.style.borderRadius = getComputedStyle(card).borderRadius;
      ph.style.background = "var(--bg)";
      ph.style.border = "1.5px dashed var(--line)";
      card.before(ph);

      card.style.position = "fixed";
      card.style.top = `${rect.top}px`;
      card.style.left = `${rect.left}px`;
      card.style.width = `${rect.width}px`;
      card.style.zIndex = "1000";
      card.style.pointerEvents = "none";
      card.style.opacity = "0.95";
      card.style.boxShadow = "0 10px 30px rgba(0,0,0,0.25)";
      card.style.transform = "scale(1.02)";
      card.style.transition = "none";
      card.classList.add("is-dragging");

      document.body.style.touchAction = 'none';
      document.body.classList.add("is-dragging-active");
    }

    function finishDrag() {
      const { card } = dragState;
      const ph = document.getElementById("drag-placeholder");

      if (ph) {
        ph.before(card);
        ph.remove();
      }

      card.style.position = "";
      card.style.top = "";
      card.style.left = "";
      card.style.width = "";
      card.style.zIndex = "";
      card.style.pointerEvents = "";
      card.style.opacity = "";
      card.style.boxShadow = "";
      card.style.transform = "";
      card.style.transition = "";
      card.classList.remove("is-dragging");

      document.body.style.touchAction = '';
      document.body.classList.remove("is-dragging-active");

      const newOrder = Array.from($("list").querySelectorAll(".habit-card")).map(c => c.dataset.habitId);
      H.sort((a, b) => newOrder.indexOf(a.id) - newOrder.indexOf(b.id));

      render();
      scheduleCloudSave();
      toast("Đã di chuyển thói quen");
    }

    document.addEventListener("pointerup", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      if (dragState.isDragging) {
        finishDrag();
      } else {
        clearTimeout(dragState.timer);
      }
      dragState = null;
    });

    document.addEventListener("pointercancel", e => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      if (dragState.isDragging) {
        finishDrag();
      } else {
        clearTimeout(dragState.timer);
      }
      dragState = null;
    });

    document.addEventListener("click", e => {
      if (e.target.closest(".habit-menu") || e.target.closest(".rank-menu")) return;
      document.querySelectorAll(".habit-menu[open], .rank-menu[open]").forEach(menu => menu.removeAttribute("open"));
      if (!e.target.closest(".week-rank-popup") && !e.target.closest("[data-k]")) {
        let changed = false;
        Object.keys(wkSel).forEach(id => {
          if (wkSel[id]) {
            wkSel[id] = null;
            wkPos[id] = null;
            changed = true;
          }
        });
        if (changed) render();
      }
    });

    // ---- Sự Kiện Trên Danh Sách Thẻ Hôm Nay ----
    $("list").addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      const idx = H.findIndex(x => x.id === t.dataset.h);
      if (idx === -1) return;
      const h = H[idx];
      const rk = h.type === "ranked";
      const rect = t.getBoundingClientRect();

      // Xóa thói quen
      if (t.dataset.del) {
        if (armed === h.id) {
          const removed = H.splice(idx, 1)[0];
          armed = null;
          scheduleCloudSave();
          toast("Đã xóa thói quen", "Hoàn tác", () => {
            H.splice(Math.min(idx, H.length), 0, removed);
            render();
            scheduleCloudSave();
            toast("Đã khôi phục thói quen");
          }, 5000);
        } else {
          armed = h.id;
          setTimeout(() => { if (armed === h.id) { armed = null; render(); } }, 3000);
        }
        render();
        return;
      }

      // Mở Modal Sửa
      if (t.dataset.edit) {
        t.closest(".habit-menu")?.removeAttribute("open");
        openEditModal(h);
        return;
      }

      // Đóng băng
      if (t.dataset.frz) {
        if (h.logs[tk]?.frozen) {
          delete h.logs[tk];
          toast("Đã tắt chế độ tạm nghỉ");
        } else {
          h.logs[tk] = { rank: null, frozen: true };
          toast("❄️ Đã đóng băng chuỗi hôm nay");
        }
        scheduleCloudSave();
        render();
        return;
      }

      // Bỏ đánh dấu (từ popup)
      if (t.dataset.clear) {
        delete h.logs[tk];
        scheduleCloudSave();
        t.closest("details").removeAttribute("open");
        render();
        return;
      }

      const pb = bestRank(h);
      const pc = calc(h).cur;
      const prevInfo = calcCareer().info;
      let k = tk;
      let ok = null;

      // Chọn rank từ popup
      if (t.dataset.r) {
        k = tk;
        ok = setLog(h, k, +t.dataset.r);
        t.closest("details").removeAttribute("open");
      }
      // Chọn rank cho một ngày trước trên hàng 7 ngày
      else if (t.dataset.wkrank) {
        const [wkK, rStr] = t.dataset.wkrank.split(":");
        k = wkK;
        ok = setLog(h, k, +rStr);
      }
      else if (t.dataset.wkclose) {
        wkSel[h.id] = null;
        wkPos[h.id] = null;
        render();
        return;
      }
      else if (t.dataset.wkclear) {
        const wkK = wkSel[h.id];
        if (wkK) delete h.logs[wkK];
        if (wkK) scheduleCloudSave();
        wkSel[h.id] = null;
        wkPos[h.id] = null;
        render();
        return;
      }
      // Tick cho simple habit
      else if (t.dataset.big) {
        k = tk;
        ok = setLog(h, k, 1);
      }
      // Chọn ngày trên week row
      else if (t.dataset.k) {
        k = t.dataset.k;
        if (!rk) {
          ok = setLog(h, k);
        } else {
          if (k < tk) {
            document.querySelectorAll(".rank-menu[open]").forEach(menu => menu.removeAttribute("open"));
            wkSel[h.id] = wkSel[h.id] === k ? null : k;
            if (wkSel[h.id]) {
              const r = rect;
              const width = Math.min(360, window.innerWidth - 24);
              const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
              const top = Math.max(12, Math.min(r.bottom + 6, window.innerHeight - 130));
              wkPos[h.id] = { left, top };
            } else {
              wkPos[h.id] = null;
            }
            render();
            return;
          } else if (!isDone(h, k)) {
            ok = setLog(h, k, 1);
          } else {
            ok = setLog(h, k, h.logs[k].rank);
          }
        }
      }

      if (ok !== null) last = h.id + k;
      if (ok) celebrate(h, k, rect, pb, pc, prevInfo);
      render();
    });

    // ---- Sự Kiện Trên Tab Thống Kê (Heatmap) ----
    $("stats").addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t || t.disabled) return;
      const h = H.find(x => x.id === t.dataset.h);
      if (!h) return;

      if (t.dataset.hmk) {
        const k = t.dataset.hmk;
        hmSel[h.id] = hmSel[h.id] === k ? null : k;
        renderStats();
        return;
      }

      if (t.dataset.hmclose) {
        hmSel[h.id] = null;
        renderStats();
        return;
      }

      if (t.dataset.hmtoggle) {
        const k = t.dataset.hmtoggle;
        const pb = bestRank(h), pc = calc(h).cur;
        const prevInfo = calcCareer().info;
        const ok = setLog(h, k, 1);
        if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
        render();
        return;
      }

      if (t.dataset.hmfrz) {
        const k = t.dataset.hmfrz;
        if (h.logs[k]?.frozen) delete h.logs[k];
        else h.logs[k] = { rank: null, frozen: true };
        scheduleCloudSave();
        render();
        return;
      }

      if (t.dataset.hmrank) {
        const [k, rStr] = t.dataset.hmrank.split(":");
        const pb = bestRank(h), pc = calc(h).cur;
        const prevInfo = calcCareer().info;
        const ok = setLog(h, k, +rStr);
        if (ok) celebrate(h, k, t.getBoundingClientRect(), pb, pc, prevInfo);
        render();
      }
    });

    // ---- Nút Nghỉ Toàn Bộ Hôm Nay ----
    $("globalFreezeBtn").onclick = () => {
      if (globalRest[tk]) {
        delete globalRest[tk];
        toast("Đã kết thúc ngày nghỉ");
      } else {
        globalRest[tk] = true;
        toast("❄️ Đã bật ngày nghỉ cho toàn bộ thói quen");
      }
      render();
      scheduleCloudSave();
    };

    // ---- Lọc Chưa Xong ----
    $("todoFilterBtn").onclick = () => {
      onlyTodo = !onlyTodo;
      render();
    };

    // ---- Chuyển Tab ----
    document.querySelector(".tabs").addEventListener("click", e => {
      const b = e.target.closest(".tab");
      if (b) {
        tab = b.dataset.tab;
        render();
      }
    });

    // ---- Form Thêm Mới Thói Quen ----
    function buildCritInputs(container, values = []) {
      container.innerHTML = RANKS.map((r, i) => `
        <div class="crit-item">
          <span>${r}</span>
          <input type="text" maxlength="20" data-ci="${i}" value="${values[i] || ""}" placeholder="vd: ${(i + 1) * 10}p">
        </div>`).join("");
    }

    function updateModalScrollLock() {
      const anyOpen = !$("editModal").hidden || !$("addModal").hidden || !$("promoModal").hidden;
      document.body.classList.toggle("modal-open", anyOpen);
    }

    function openAddModal() {
      $("nm").value = "";
      $("startDate").max = tk;
      $("startDate").value = tk;
      nt = "simple";
      ni = "✨";
      $("icons").innerHTML = ICON_LIST.map(i => `<button type="button" class="opt${i === ni ? " on" : ""}" data-i="${i}">${i}</button>`).join("");
      $("types").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === nt));
      $("addCritWrap").hidden = true;
      buildCritInputs($("addCritGrid"));
      $("addModal").hidden = false;
      updateModalScrollLock();
      requestAnimationFrame(() => $("nm").focus());
    }

    function closeAddModal() {
      $("addModal").hidden = true;
      updateModalScrollLock();
      $("addbtn").focus();
    }

    $("addbtn").onclick = openAddModal;
    $("closeAdd").onclick = closeAddModal;

    $("addModal").addEventListener("click", e => {
      if (e.target === $("addModal")) {
        closeAddModal();
        return;
      }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.t) {
        nt = b.dataset.t;
        $("types").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
        $("addCritWrap").hidden = nt !== "ranked";
      } else if (b.dataset.i) {
        ni = b.dataset.i;
        $("icons").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
      } else if (b.id === "save") {
        addHabit();
      }
    });

    $("nm").addEventListener("keydown", e => { if (e.key === "Enter") addHabit(); });

    function addHabit() {
      const v = $("nm").value.trim();
      if (!v) return $("nm").focus();
      const startDate = $("startDate").value || tk;
      if (startDate > tk) {
        toast("Ngày bắt đầu không thể ở tương lai");
        return $("startDate").focus();
      }
      const criteria = Array.from($("addCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
      H.push({
        id: "h" + Date.now(),
        createdAt: tk,
        startDate,
        icon: ni,
        name: v,
        type: nt,
        criteria,
        logs: {}
      });
      closeAddModal();
      render();
      scheduleCloudSave();
      toast("Đã thêm thói quen mới");
    }

    // ---- Modal Chỉnh Sửa Thói Quen ----
    function openEditModal(h) {
      editingId = h.id;
      editIcon = h.icon || "✨";
      editType = h.type || "simple";
      $("editNm").value = h.name;
      $("editStartDate").max = tk;
      $("editStartDate").value = habitStartKey(h);
      $("editIcons").innerHTML = ICON_LIST.map(i => `<button class="opt${i === editIcon ? " on" : ""}" data-ei="${i}">${i}</button>`).join("");
      $("editTypes").querySelectorAll(".opt").forEach(b => b.classList.toggle("on", b.dataset.t === editType));
      $("editCritWrap").hidden = editType !== "ranked";
      buildCritInputs($("editCritGrid"), h.criteria || []);
      $("editModal").hidden = false;
      updateModalScrollLock();
      $("editNm").focus();
    }

    $("closeEdit").onclick = () => { $("editModal").hidden = true; updateModalScrollLock(); };
    $("editModal").addEventListener("click", e => {
      if (e.target === $("editModal")) { $("editModal").hidden = true; updateModalScrollLock(); }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.ei) {
        editIcon = b.dataset.ei;
        $("editIcons").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
      } else if (b.dataset.t) {
        editType = b.dataset.t;
        $("editTypes").querySelectorAll(".opt").forEach(c => c.classList.toggle("on", c === b));
        $("editCritWrap").hidden = editType !== "ranked";
      }
    });

    $("saveEdit").onclick = () => {
      const h = H.find(x => x.id === editingId);
      if (!h) return;
      const v = $("editNm").value.trim();
      if (!v) return $("editNm").focus();
      const startDate = $("editStartDate").value;
      if (!startDate) {
        toast("Vui lòng chọn ngày bắt đầu");
        return $("editStartDate").focus();
      }
      if (startDate > tk) {
        toast("Ngày bắt đầu không thể ở tương lai");
        return $("editStartDate").focus();
      }
      h.name = v;
      h.icon = editIcon;
      h.type = editType;
      h.startDate = startDate;
      h.criteria = Array.from($("editCritGrid").querySelectorAll("input")).map(inp => inp.value.trim());
      if (editType === "ranked") {
        Object.values(h.logs).forEach(l => { if (!l.frozen && !l.rank) l.rank = 1; });
      }
      $("editModal").hidden = true;
      updateModalScrollLock();
      render();
      scheduleCloudSave();
      toast("Đã lưu thay đổi");
    };

    // Khởi chạy lần đầu
    render();
    void initializeFirebase();
  
