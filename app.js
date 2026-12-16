
    import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import { getFirestore, doc, getDoc, setDoc, onSnapshot, collection, addDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    // =========================================================================
    // 1. CLOUD DATABASE & AUTH INFRASTRUCTURE
    // =========================================================================
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'pathly-v2-uz';
    let db = null;
    let auth = null;
    let fbUser = null;
    let cloudConnected = false;

    const appState = {
      currentPage: 'index.html', // 'index.html' | 'game-quiz.html' | 'auth.html' | 'dashboard.html' | 'discover.html' | 'community.html'
      authMode: 'register', // 'register' | 'login'
      currentUser: null,
      gameStep: 0,
      gameTraits: [], // ['logic', 'creative', 'leadership', 'builder']
      deepStep: 0,
      deepCodes: [],
      isAnalyzing: false,
      retakeDeep: false,
      allUsers: [],
      chatPartner: null,
      chatMessages: [],
      unsubUsers: null,
      unsubChat: null,
      activeLoopCleanup: null,
      goalInterval: null
    };

    const ARCHETYPES = {
      logic: {
        id: 'logic',
        title: 'Tizim Strategi',
        tag: 'Mantiq & Algoritm',
        gradient: 'from-indigo-500 to-cyan-400',
        textClass: 'text-cyan-400',
        desc: 'Murakkab muammolarni tahlil qilib, aniq mantiqiy yechimlar va kelajak tizimlarini quruvchi tafakkur egasi.'
      },
      creative: {
        id: 'creative',
        title: 'Kreativ Arxitektor',
        tag: 'Dizayn & Innovatsiya',
        gradient: 'from-fuchsia-500 to-amber-400',
        textClass: 'text-fuchsia-400',
        desc: 'G‘oyalarni estetik shaklga keltiradigan, vizual uyg‘unlik va yangicha uslub yaratuvchi ijodkor.'
      },
      leadership: {
        id: 'leadership',
        title: 'Insonparvar Lider',
        tag: 'Kommunikatsiya & Boshqaruv',
        gradient: 'from-emerald-500 to-teal-400',
        textClass: 'text-emerald-400',
        desc: 'Insonlarni umumiy maqsad atrofida birlashtira oladigan, empatiya va strategik qaror qabul qilish ustasi.'
      },
      builder: {
        id: 'builder',
        title: 'Texno-Innovator',
        tag: 'Amaliyot & Konstruksiya',
        gradient: 'from-violet-500 to-rose-500',
        textClass: 'text-violet-400',
        desc: 'Noldan real mahsulot, texnologiya va mexanizmlar yaratishni yoqtiradigan amaliyotchi kashfiyotchi.'
      }
    };

    const DEEP_QUESTIONS = [
      {
        q: 'Qaysi turdagi vazifalar sizga eng ko‘p energiya beradi?',
        opts: [
          { t: 'Murakkab kod, ma’lumotlar tahlili va mantiqiy tizimlar qurish', c: 'I' },
          { t: 'Vizual dizayn, kontent, video yoki yangi badiiy g‘oya yaratish', c: 'A' },
          { t: 'Odamlar bilan ishlash, jamoani boshqarish va yordam berish', c: 'S' },
          { t: 'Yangi biznes g‘oya boshlash, sotuv va bozor o‘sishini rejalash', c: 'E' }
        ]
      },
      {
        q: 'Ideal ish kuningiz qanday ko‘rinishda bo‘ladi?',
        opts: [
          { t: 'Chuqur fokus (Deep Work) bilan mustaqil murakkab masala yechish', c: 'I' },
          { t: 'Erkin ijodiy muhitda yangi interfeys yoki brend ustida ishlash', c: 'A' },
          { t: 'Uchrashuvlar, jamoaviy muhokamalar va odamlarni ilhomlantirish', c: 'S' },
          { t: 'Tezkor qarorlar qabul qilish va loyihani bozorga olib chiqish', c: 'E' }
        ]
      },
      {
        q: 'Yangi texnologiya yoki trend chiqqanda birinchi nima qilasiz?',
        opts: [
          { t: 'Uning ichki algoritmi va qanday ishlash mexanizmini o‘rganaman', c: 'I' },
          { t: 'Undan qanday chiroyli va noodatiy dizayn/san’at qilishni sinayman', c: 'A' },
          { t: 'Bu texnologiya odamlar hayotini qanday yengillashtirishini o‘ylayman', c: 'S' },
          { t: 'Bu orqali qanday yangi startap yoki daromad manbai qilishni ko‘raman', c: 'E' }
        ]
      },
      {
        q: 'Sizni eng ko‘p ilhomlantiradigan natija qaysi?',
        opts: [
          { t: 'Xatosiz va mukammal ishlaydigan dastur yoki tizim yaratish', c: 'I' },
          { t: 'Ko‘rgan odamni hayratda qoldiradigan estetik mahsulot', c: 'A' },
          { t: 'Kimningdir rivojlanishiga va muvaffaqiyatiga sababchi bo‘lish', c: 'S' },
          { t: 'Noldan boshlangan loyihani yirik kompaniyaga aylantirish', c: 'E' }
        ]
      },
      {
        q: 'Jamoaviy loyihada qaysi rolni tabiiy ravishda o‘z zimmangizga olasiz?',
        opts: [
          { t: 'Arxitektor — texnik reja va mantiqiy tuzilmani tuzuvchi', c: 'I' },
          { t: 'Dizayner — mahsulot ko‘rinishi va foydalanuvchi hissini yaratuvchi', c: 'A' },
          { t: 'Koordinator — jamoa ruhini ko‘taruvchi va muammolarni hal qiluvchi', c: 'S' },
          { t: 'Lider / Founder — maqsad qo‘yuvchi va tashqi dunyo bilan ishlovchi', c: 'E' }
        ]
      },
      {
        q: 'Qaysi ko‘nikmani 1 yil ichida eng yuqori darajaga olib chiqmoqchisiz?',
        opts: [
          { t: 'Sun’iy intellekt, dasturlash va tizim muhandisligi', c: 'I' },
          { t: 'UI/UX dizayn, 3D grafika va raqamli kreativlik', c: 'A' },
          { t: 'Mahsulot boshqaruvi (Product Management) va psixologiya', c: 'S' },
          { t: 'Tadbirkorlik, marketing va strategik menejment', c: 'E' }
        ]
      },
      {
        q: 'Qaror qabul qilishda asosiy mezon nima?',
        opts: [
          { t: 'Aniq ma’lumotlar, faktlar va mantiqiy isbot', c: 'I' },
          { t: 'Ichki did, intuitsiya va o‘ziga xoslik', c: 'A' },
          { t: 'Insonlar manfaati va jamoaviy uyg‘unlik', c: 'S' },
          { t: 'Tezlik, samaradorlik va strategik ustunlik', c: 'E' }
        ]
      },
      {
        q: '10 yildan so‘ng o‘zingizni qaysi maqomda ko‘rasiz?',
        opts: [
          { t: 'Jahon darajasidagi texnologik arxitektor yoki AI tadqiqotchi', c: 'I' },
          { t: 'Mashhur dizayn studiyasi asoschisi yoki kreativ direktor', c: 'A' },
          { t: 'Minglab yoshlarni birlashtirgan ta’lim yoki ijtimoiy lider', c: 'S' },
          { t: 'Xalqaro miqyosdagi texnologik startap asoschisi (CEO)', c: 'E' }
        ]
      }
    ];

    async function initCloud() {
      try {
        if (typeof __firebase_config !== 'undefined' && __firebase_config) {
          const cfg = JSON.parse(__firebase_config);
          const app = initializeApp(cfg);
          auth = getAuth(app);
          db = getFirestore(app);

          if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            await signInWithCustomToken(auth, __initial_auth_token);
          } else {
            await signInAnonymously(auth);
          }
          fbUser = auth.currentUser;
          cloudConnected = true;
          listenToRealUsers();
        }
      } catch (e) {
        cloudConnected = false;
      }
    }

    function listenToRealUsers() {
      if (!cloudConnected || !db || !fbUser) return;
      if (appState.unsubUsers) appState.unsubUsers();

      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'pathly_v2_users');
      appState.unsubUsers = onSnapshot(colRef, (snap) => {
        const users = [];
        snap.forEach(d => users.push({ id: d.id, ...d.data() }));
        appState.allUsers = users;

        if (appState.currentUser) {
          const updatedSelf = users.find(u => u.username === appState.currentUser.username);
          if (updatedSelf) {
            appState.currentUser = updatedSelf;
            sessionStorage.setItem('pathly_v2_session', JSON.stringify(updatedSelf));
          }
        }
        if (appState.currentPage === 'community.html') {
          renderCommunityPage();
        }
      }, () => {});
    }

    async function persistUser(userObj) {
      appState.currentUser = userObj;
      sessionStorage.setItem('pathly_v2_session', JSON.stringify(userObj));

      const idx = appState.allUsers.findIndex(u => u.username === userObj.username);
      if (idx >= 0) appState.allUsers[idx] = userObj;
      else appState.allUsers.push(userObj);

      if (cloudConnected && db && fbUser) {
        try {
          const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'pathly_v2_users', userObj.username);
          await setDoc(docRef, userObj, { merge: true });
        } catch (e) {}
      }
    }

    async function lookupUser(username) {
      const localMatch = appState.allUsers.find(u => u.username === username);
      if (localMatch) return localMatch;
      if (cloudConnected && db && fbUser) {
        try {
          const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'pathly_v2_users', username);
          const snap = await getDoc(docRef);
          if (snap.exists()) return { id: snap.id, ...snap.data() };
        } catch (e) {}
      }
      return null;
    }

    // =========================================================================
    // 2. HELPERS & TOAST NOTIFICATIONS
    // =========================================================================
    function notify(msg, type = 'info') {
      const stack = document.getElementById('toast-stack');
      const el = document.createElement('div');
      const colors = {
        info: 'border-indigo-500/40 bg-surface/95 text-zinc-100',
        success: 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100',
        error: 'border-rose-500/40 bg-rose-950/90 text-rose-100'
      };
      el.className = `pointer-events-auto px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl text-xs sm:text-sm font-medium flex items-center gap-2.5 pop-item ${colors[type] || colors.info}`;
      el.innerHTML = `
        <span class="w-2 h-2 rounded-full ${type === 'success' ? 'bg-emerald-400' : type === 'error' ? 'bg-rose-400' : 'bg-indigo-400'}"></span>
        <span>${esc(msg)}</span>
      `;
      stack.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(8px)';
        el.style.transition = 'all 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 3200);
    }

    function esc(s) {
      if (!s) return '';
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    // =========================================================================
    // 3. DEDICATED MULTI-PAGE ROUTER
    // =========================================================================
    window.goPage = function(pageFile, opts = {}) {
      if (appState.activeLoopCleanup) {
        appState.activeLoopCleanup();
        appState.activeLoopCleanup = null;
      }
      if (appState.goalInterval) {
        clearInterval(appState.goalInterval);
        appState.goalInterval = null;
      }

      if (opts.authMode) appState.authMode = opts.authMode;

      // Protect private pages
      if (['dashboard.html', 'discover.html', 'community.html'].includes(pageFile) && !appState.currentUser) {
        pageFile = 'index.html';
      }

      appState.currentPage = pageFile;
      window.location.hash = `#/${pageFile}`;
      document.getElementById('footer-page-name').textContent = pageFile;

      const header = document.getElementById('auth-header');
      const isAuthArea = ['dashboard.html', 'discover.html', 'community.html'].includes(pageFile) && appState.currentUser;

      if (isAuthArea) {
        header.classList.remove('hidden');
        document.getElementById('current-file-pill').textContent = pageFile;
        document.getElementById('header-handle').textContent = `@${appState.currentUser.username}`;
        document.querySelectorAll('.top-nav-item').forEach(btn => {
          const r = btn.getAttribute('data-route');
          if (r === pageFile) {
            btn.className = 'top-nav-item px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/35 transition-all whitespace-nowrap flex items-center gap-1.5';
          } else {
            btn.className = 'top-nav-item px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent transition-all whitespace-nowrap flex items-center gap-1.5';
          }
        });
      } else {
        header.classList.add('hidden');
      }

      const mount = document.getElementById('page-mount');
      switch (pageFile) {
        case 'index.html': renderIndexLanding(mount); break;
        case 'game-quiz.html': renderGameQuizPage(mount); break;
        case 'auth.html': renderAuthPage(mount); break;
        case 'dashboard.html': renderDashboardPage(mount); break;
        case 'discover.html': renderDiscoverPage(mount); break;
        case 'community.html': renderCommunityPage(mount); break;
        default: renderIndexLanding(mount);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.logoutUser = function() {
      appState.currentUser = null;
      sessionStorage.removeItem('pathly_v2_session');
      if (appState.unsubChat) appState.unsubChat();
      notify('Hisobdan chiqdingiz', 'info');
      goPage('index.html');
    };

    // =========================================================================
    // 4. PAGE 1: index.html (TOP "Kirish" + SPRING-CHASING "Men nimaga qiziqaman ?")
    // =========================================================================
    function renderIndexLanding(mount) {
      mount.innerHTML = `
        <div id="landing-arena" class="relative flex-1 flex flex-col justify-between min-h-[calc(100vh-44px)] overflow-hidden select-none page-view">
          <!-- Minimalist Top Header with ONLY "Kirish" button -->
          <div id="top-kirish-zone" class="w-full pt-6 px-6 flex justify-end sm:justify-center items-center z-30">
            <button
              id="top-kirish-btn"
              onclick="goPage('auth.html', { authMode: 'login' })"
              class="px-6 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/15 hover:border-indigo-400/50 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white tracking-wide transition-all backdrop-blur-md shadow-lg">
              Kirish
            </button>
          </div>

          <!-- Center Stage where the Chasing Button lives -->
          <div class="flex-1 flex items-center justify-center relative">
            <button
              id="chase-hero-btn"
              onclick="startMiniGameSuite()"
              class="relative z-20 px-8 py-5 sm:px-12 sm:py-6 rounded-full bg-gradient-to-b from-zinc-900/95 to-obsidian/95 border border-indigo-400/35 text-white font-display text-xl sm:text-3xl font-bold tracking-tight cursor-pointer focus:outline-none">
              <span class="bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent">
                Men nimaga qiziqaman ?
              </span>
            </button>
          </div>

          <div class="h-8"></div>
        </div>
      `;

      // Spring Physics Cursor-Chasing Logic with Safe Return near "Kirish"
      const arena = document.getElementById('landing-arena');
      const chaseBtn = document.getElementById('chase-hero-btn');
      const kirishBtn = document.getElementById('top-kirish-btn');
      if (!arena || !chaseBtn || !kirishBtn) return;

      let targetX = 0;
      let targetY = 0;
      let currentX = 0;
      let currentY = 0;
      let pointerActive = false;
      let rafId = null;

      function onPointerMove(e) {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        const kirishRect = kirishBtn.getBoundingClientRect();
        const kirishCenterX = kirishRect.left + kirishRect.width / 2;
        const kirishCenterY = kirishRect.top + kirishRect.height / 2;
        const distToKirish = Math.hypot(clientX - kirishCenterX, clientY - kirishCenterY);

        // When cursor approaches top "Kirish" button (or top 135px zone), return smoothly to dead center!
        if (distToKirish < 175 || clientY < 130) {
          targetX = 0;
          targetY = 0;
          pointerActive = false;
          return;
        }

        pointerActive = true;
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;

        // Follow cursor smoothly within comfortable viewport bounds
        const maxOffsetX = Math.min(260, window.innerWidth * 0.28);
        const maxOffsetY = Math.min(180, window.innerHeight * 0.24);
        const rawDx = (clientX - centerX) * 0.62;
        const rawDy = (clientY - centerY) * 0.62;

        targetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, rawDx));
        targetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, rawDy));
      }

      function onPointerLeave() {
        targetX = 0;
        targetY = 0;
        pointerActive = false;
      }

      function physicsTick() {
        // Spring lerp interpolation
        const ease = pointerActive ? 0.085 : 0.11;
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;

        const tiltX = (currentY / 180) * -6;
        const tiltY = (currentX / 260) * 6;
        chaseBtn.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) perspective(600px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;

        rafId = requestAnimationFrame(physicsTick);
      }

      window.addEventListener('mousemove', onPointerMove, { passive: true });
      window.addEventListener('touchmove', onPointerMove, { passive: true });
      document.addEventListener('mouseleave', onPointerLeave);
      rafId = requestAnimationFrame(physicsTick);

      appState.activeLoopCleanup = () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onPointerMove);
        window.removeEventListener('touchmove', onPointerMove);
        document.removeEventListener('mouseleave', onPointerLeave);
      };
    }

    window.startMiniGameSuite = function() {
      appState.gameStep = 0;
      appState.gameTraits = [];
      goPage('game-quiz.html');
    };

    // =========================================================================
    // 5. PAGE 2: game-quiz.html (4 INTERACTIVE MINI-GAMES FOR 4 QUESTIONS)
    // =========================================================================
    function renderGameQuizPage(mount) {
      if (appState.activeLoopCleanup) {
        appState.activeLoopCleanup();
        appState.activeLoopCleanup = null;
      }

      const step = appState.gameStep;
      if (step >= 4) {
        renderGameResultScreen(mount);
        return;
      }

      const meta = [
        {
          num: '01 / 04',
          title: '1-O‘yin: Koinot Yo‘nalishi',
          prompt: 'Noma’lum muammo qarshisida turibsiz. Energiya kemangizni o‘zingizga eng yaqin portal tomon boshqaring (yoki portalga bosing)!',
          hint: 'Sichqoncha / barmoq bilan kemani portalga olib boring'
        },
        {
          num: '02 / 04',
          title: '2-O‘yin: Signal Tutuvchi (8 soniya)',
          prompt: 'Sizga eng yoqadigan ish muhiti to‘lqinlarini tuting! Eng ko‘p to‘plagan rangingiz javobingizni belgilaydi.',
          hint: 'Tushayotgan yorqin signallarni bosing yoki kemani ostiga olib boring'
        },
        {
          num: '03 / 04',
          title: '3-O‘yin: Reaktor Balansi',
          prompt: 'Markazdagi energiya yadrosini tortib, sizning ichki instinktingizni aks ettiruvchi zonaga uchiring!',
          hint: 'Yadroni bosib torting va qo‘yib yuboring (yoki zonani bosing)'
        },
        {
          num: '04 / 04',
          title: '4-O‘yin: Kelajak Kiber-Qulfi',
          prompt: '5 yildan so‘ng qanday iz qoldirmoqchisiz? Kiber-g‘ildirakni aylantirib o‘z missiyangizni qulflang!',
          hint: 'G‘ildirak sektorlaridan birini bosing va «Missiyani Qulflash» tugmasini bosing'
        }
      ][step];

      mount.innerHTML = `
        <section class="flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-4xl mx-auto w-full page-view">
          <!-- Progress Bar -->
          <div class="w-full mb-5">
            <div class="flex items-center justify-between text-xs font-mono text-zinc-400 mb-2">
              <span class="text-indigo-400 font-semibold">${meta.num} • INTERAKTIV DIAGNOSTIKA</span>
              <button onclick="goPage('index.html')" class="text-zinc-500 hover:text-zinc-300">✕ Chiqish</button>
            </div>
            <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-cyan-400 transition-all duration-500" style="width: ${((step + 1) / 4) * 100}%"></div>
            </div>
          </div>

          <!-- Game Card -->
          <div class="w-full glass-surface rounded-3xl p-5 sm:p-7 shadow-2xl">
            <div class="mb-4">
              <span class="text-[11px] uppercase tracking-widest text-cyan-400 font-semibold">${meta.title}</span>
              <h1 class="font-display text-lg sm:text-2xl font-bold text-white mt-1 leading-snug">${meta.prompt}</h1>
              <p class="text-xs text-zinc-400 mt-1">${meta.hint}</p>
            </div>

            <!-- Interactive Arena Container -->
            <div id="mini-game-arena" class="relative w-full h-[360px] sm:h-[400px] rounded-2xl bg-[#06070b] border border-white/10 overflow-hidden"></div>
          </div>
        </section>
      `;

      const arena = document.getElementById('mini-game-arena');
      if (step === 0) initGame1PortalPilot(arena);
      else if (step === 1) initGame2SignalCatcher(arena);
      else if (step === 2) initGame3ReactorSlingshot(arena);
      else if (step === 3) initGame4CyberDial(arena);
    }

    function recordGameAnswer(trait) {
      if (appState.activeLoopCleanup) {
        appState.activeLoopCleanup();
        appState.activeLoopCleanup = null;
      }
      appState.gameTraits[appState.gameStep] = trait;
      appState.gameStep++;
      renderGameQuizPage(document.getElementById('page-mount'));
    }

    // MINI-GAME 1: Koinot Yo'nalishi (Steer glowing energy ship into 1 of 4 portals)
    function initGame1PortalPilot(arena) {
      arena.innerHTML = `<canvas id="g1-canvas" class="game-canvas"></canvas>`;
      const canvas = document.getElementById('g1-canvas');
      const ctx = canvas.getContext('2d');

      const portals = [
        { trait: 'logic', label: 'Mantiq & Tizim', sub: 'Algoritm bilan yechaman', color: '#38bdf8', rx: 0.22, ry: 0.25 },
        { trait: 'creative', label: 'Dizayn & San’at', sub: 'Yangi shakl yarataman', color: '#e879f9', rx: 0.78, ry: 0.25 },
        { trait: 'leadership', label: 'Jamoa & Liderlik', sub: 'Odamlarni birlashtiraman', color: '#34d399', rx: 0.22, ry: 0.75 },
        { trait: 'builder', label: 'Amaliy & Texno', sub: 'Prototip yasab sinayman', color: '#fbbf24', rx: 0.78, ry: 0.75 }
      ];

      let w = 0, h = 0;
      let ship = { x: 0, y: 0, tx: 0, ty: 0 };
      let locked = false;
      let angle = 0;
      let rafId = null;

      function resize() {
        const rect = arena.getBoundingClientRect();
        w = canvas.width = rect.width;
        h = canvas.height = rect.height;
        if (!ship.x) {
          ship.x = ship.tx = w / 2;
          ship.y = ship.ty = h / 2;
        }
      }
      resize();
      window.addEventListener('resize', resize);

      function updateTarget(e) {
        if (locked) return;
        const rect = canvas.getBoundingClientRect();
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        ship.tx = cx - rect.left;
        ship.ty = cy - rect.top;
      }

      function handleClick(e) {
        updateTarget(e);
        portals.forEach(p => {
          const px = p.rx * w;
          const py = p.ry * h;
          if (Math.hypot(ship.tx - px, ship.ty - py) < 64 && !locked) {
            locked = true;
            notify(`Tanlandi: ${p.label}`, 'success');
            setTimeout(() => recordGameAnswer(p.trait), 260);
          }
        });
      }

      canvas.addEventListener('mousemove', updateTarget);
      canvas.addEventListener('touchmove', updateTarget, { passive: true });
      canvas.addEventListener('click', handleClick);

      function loop() {
        angle += 0.03;
        ctx.clearRect(0, 0, w, h);

        // Grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < w; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
        for (let gy = 0; gy < h; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

        // Move ship smoothly
        ship.x += (ship.tx - ship.x) * 0.14;
        ship.y += (ship.ty - ship.y) * 0.14;

        // Draw Portals
        portals.forEach(p => {
          const px = p.rx * w;
          const py = p.ry * h;
          const dist = Math.hypot(ship.x - px, ship.y - py);
          const hover = dist < 68;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angle);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = hover ? 3.5 : 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, hover ? 46 : 40, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Portal core glow
          const grad = ctx.createRadialGradient(px, py, 4, px, py, 44);
          grad.addColorStop(0, p.color + '55');
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, 44, 0, Math.PI * 2);
          ctx.fill();

          // Labels
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.label, px, py + 58);
          ctx.fillStyle = '#9ca3af';
          ctx.font = '11px Inter, sans-serif';
          ctx.fillText(p.sub, px, py + 74);

          if (dist < 42 && !locked) {
            locked = true;
            notify(`Tanlandi: ${p.label}`, 'success');
            setTimeout(() => recordGameAnswer(p.trait), 260);
          }
        });

        // Draw Energy Ship
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#818cf8';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(ship.x, ship.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);

      appState.activeLoopCleanup = () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }

    // MINI-GAME 2: Signal Tutuvchi (Catch falling colored work-environment nodes in 8s)
    function initGame2SignalCatcher(arena) {
      const types = [
        { trait: 'logic', name: 'Chuqur Fokus & Kod', color: '#38bdf8', count: 0 },
        { trait: 'creative', name: 'Vizual & Kreativ Oqim', color: '#e879f9', count: 0 },
        { trait: 'leadership', name: 'Jamoa & Muloqot', color: '#34d399', count: 0 },
        { trait: 'builder', name: 'Tezkor Tajriba & Amaliyot', color: '#fbbf24', count: 0 }
      ];

      arena.innerHTML = `
        <div class="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div class="flex flex-wrap gap-1.5">
            ${types.map((t, i) => `
              <span id="sig-badge-${i}" class="px-2.5 py-1 rounded-lg bg-black/70 border border-white/10 text-[11px] font-medium flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full" style="background:${t.color}"></span>
                <span class="text-zinc-300">${t.name}:</span>
                <strong id="sig-cnt-${i}" class="text-white font-mono">0</strong>
              </span>
            `).join('')}
          </div>
          <span id="sig-timer" class="px-3 py-1 rounded-lg bg-indigo-600/30 border border-indigo-400/40 text-xs font-mono font-bold text-white">08s</span>
        </div>
        <canvas id="g2-canvas" class="game-canvas"></canvas>
      `;

      const canvas = document.getElementById('g2-canvas');
      const ctx = canvas.getContext('2d');
      let w = 0, h = 0;
      let catcherX = 0;
      let orbs = [];
      let timeLeft = 8;
      let finished = false;
      let rafId = null;

      function resize() {
        const rect = arena.getBoundingClientRect();
        w = canvas.width = rect.width;
        h = canvas.height = rect.height;
        if (!catcherX) catcherX = w / 2;
      }
      resize();
      window.addEventListener('resize', resize);

      // Spawn initial waves
      for (let i = 0; i < 10; i++) spawnOrb(true);

      function spawnOrb(randomY = false) {
        const idx = Math.floor(Math.random() * types.length);
        orbs.push({
          typeIdx: idx,
          x: 36 + Math.random() * Math.max(60, w - 72),
          y: randomY ? 60 + Math.random() * (h * 0.5) : 50,
          vy: 1.5 + Math.random() * 1.4,
          r: 20
        });
      }

      function collectOrb(index) {
        const o = orbs[index];
        if (!o) return;
        types[o.typeIdx].count++;
        const cntEl = document.getElementById(`sig-cnt-${o.typeIdx}`);
        if (cntEl) cntEl.textContent = types[o.typeIdx].count;
        orbs.splice(index, 1);
        spawnOrb(false);
      }

      canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        catcherX = e.clientX - rect.left;
      });
      canvas.addEventListener('touchmove', (e) => {
        const rect = canvas.getBoundingClientRect();
        catcherX = e.touches[0].clientX - rect.left;
      }, { passive: true });
      canvas.addEventListener('click', (e) => {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        catcherX = cx;
        for (let i = orbs.length - 1; i >= 0; i--) {
          if (Math.hypot(orbs[i].x - cx, orbs[i].y - cy) < 38) {
            collectOrb(i);
            break;
          }
        }
      });

      const timerInt = setInterval(() => {
        timeLeft--;
        const tEl = document.getElementById('sig-timer');
        if (tEl) tEl.textContent = `0${Math.max(0, timeLeft)}s`;
        if (timeLeft <= 0 && !finished) {
          finished = true;
          clearInterval(timerInt);
          const winner = [...types].sort((a, b) => b.count - a.count)[0];
          notify(`Eng ko‘p signal: ${winner.name}`, 'success');
          recordGameAnswer(winner.trait);
        }
      }, 1000);

      function loop() {
        ctx.clearRect(0, 0, w, h);

        // Draw Collector Platform
        ctx.fillStyle = 'rgba(99, 102, 241, 0.25)';
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(catcherX - 52, h - 26, 104, 12, 6);
        ctx.fill();
        ctx.stroke();

        // Update & draw falling signal nodes
        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          const t = types[o.typeIdx];
          o.y += o.vy;

          // Check paddle catch
          if (o.y + o.r >= h - 28 && o.y - o.r <= h - 10 && Math.abs(o.x - catcherX) < 62) {
            collectOrb(i);
            continue;
          }

          if (o.y > h + 24) {
            orbs.splice(i, 1);
            spawnOrb(false);
            continue;
          }

          ctx.fillStyle = t.color + '33';
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(o.x, o.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (!finished) rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);

      appState.activeLoopCleanup = () => {
        finished = true;
        clearInterval(timerInt);
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }

    // MINI-GAME 3: Reaktor Balansi (Slingshot / Launch Core into 1 of 4 Instinct Zones)
    function initGame3ReactorSlingshot(arena) {
      arena.innerHTML = `<canvas id="g3-canvas" class="game-canvas"></canvas>`;
      const canvas = document.getElementById('g3-canvas');
      const ctx = canvas.getContext('2d');

      const zones = [
        { trait: 'builder', title: 'Yangi Narsa Yasash', color: '#fbbf24' },
        { trait: 'logic', title: 'Qonuniyatni Tahlil Qilish', color: '#38bdf8' },
        { trait: 'creative', title: 'G‘oya va Dizayn Ixtirosi', color: '#e879f9' },
        { trait: 'leadership', title: 'Insonlar Muammosini Yechish', color: '#34d399' }
      ];

      let w = 0, h = 0;
      let core = { x: 0, y: 0, vx: 0, vy: 0, dragging: false, launched: false };
      let resolved = false;
      let rafId = null;

      function resize() {
        const rect = arena.getBoundingClientRect();
        w = canvas.width = rect.width;
        h = canvas.height = rect.height;
        if (!core.launched) {
          core.x = w / 2;
          core.y = h - 75;
        }
      }
      resize();
      window.addEventListener('resize', resize);

      function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: cx - rect.left, y: cy - rect.top };
      }

      canvas.addEventListener('mousedown', (e) => {
        const p = getPos(e);
        if (Math.hypot(p.x - core.x, p.y - core.y) < 42) core.dragging = true;
      });
      canvas.addEventListener('touchstart', (e) => {
        const p = getPos(e);
        if (Math.hypot(p.x - core.x, p.y - core.y) < 48) core.dragging = true;
      }, { passive: true });

      canvas.addEventListener('mousemove', (e) => {
        if (!core.dragging) return;
        const p = getPos(e);
        core.x = p.x;
        core.y = Math.max(h - 140, Math.min(h - 24, p.y));
      });
      canvas.addEventListener('touchmove', (e) => {
        if (!core.dragging) return;
        const p = getPos(e);
        core.x = p.x;
        core.y = Math.max(h - 140, Math.min(h - 24, p.y));
      }, { passive: true });

      function releaseCore() {
        if (!core.dragging) return;
        core.dragging = false;
        const anchorX = w / 2;
        const anchorY = h - 75;
        const dx = anchorX - core.x;
        const dy = anchorY - core.y;
        if (Math.hypot(dx, dy) > 12) {
          core.vx = dx * 0.22;
          core.vy = Math.min(-9, dy * 0.25);
          core.launched = true;
        } else {
          core.x = anchorX;
          core.y = anchorY;
        }
      }

      canvas.addEventListener('mouseup', releaseCore);
      canvas.addEventListener('touchend', releaseCore);

      // Direct click on top zones also works smoothly
      canvas.addEventListener('click', (e) => {
        if (core.launched || resolved) return;
        const p = getPos(e);
        if (p.y < 115) {
          const idx = Math.min(3, Math.floor((p.x / w) * 4));
          resolved = true;
          notify(`Instinkt tanlandi: ${zones[idx].title}`, 'success');
          recordGameAnswer(zones[idx].trait);
        }
      });

      function loop() {
        ctx.clearRect(0, 0, w, h);
        const slotW = w / 4;

        // Draw 4 Top Reactor Zones
        zones.forEach((z, i) => {
          const zx = i * slotW;
          ctx.fillStyle = z.color + '1c';
          ctx.strokeStyle = z.color + '88';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(zx + 8, 14, slotW - 16, 86, 16);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          const words = z.title.split(' ');
          ctx.fillText(words.slice(0, 2).join(' '), zx + slotW / 2, 52);
          if (words.length > 2) {
            ctx.fillStyle = '#d4d4d8';
            ctx.font = '11px Inter, sans-serif';
            ctx.fillText(words.slice(2).join(' '), zx + slotW / 2, 70);
          }
        });

        // Anchor Slingshot line
        const anchorX = w / 2;
        const anchorY = h - 75;
        if (core.dragging) {
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(anchorX, anchorY);
          ctx.lineTo(core.x, core.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (core.launched) {
          core.x += core.vx;
          core.y += core.vy;
          if (core.x < 20 || core.x > w - 20) core.vx *= -1;

          if (core.y <= 95 && !resolved) {
            resolved = true;
            const hitIdx = Math.max(0, Math.min(3, Math.floor((core.x / w) * 4)));
            notify(`Instinkt tanlandi: ${zones[hitIdx].title}`, 'success');
            setTimeout(() => recordGameAnswer(zones[hitIdx].trait), 220);
          }
        }

        // Draw Energy Core
        ctx.fillStyle = '#6366f1';
        ctx.shadowColor = '#6366f1';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(core.x, core.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(core.x, core.y, 7, 0, Math.PI * 2);
        ctx.fill();

        rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);

      appState.activeLoopCleanup = () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }

    // MINI-GAME 4: Kelajak Kiber-Qulfi (Interactive Rotating Cyber-Dial)
    function initGame4CyberDial(arena) {
      const missions = [
        { trait: 'logic', title: 'Murakkab Tizimlar Qurish', desc: 'Eng ilg‘or algoritm va raqamli arxitektura yaratish', color: '#38bdf8' },
        { trait: 'creative', title: 'Dizayn & Uslub Inqilobi', desc: 'Insonlar hayratlanadigan vizual va ijodiy mahsulotlar', color: '#e879f9' },
        { trait: 'leadership', title: 'Minglab Yoshlarga Yo‘l', desc: 'Hamjamiyatni boshqarish va ijobiy o‘zgarish qilish', color: '#34d399' },
        { trait: 'builder', title: 'Yangi Texnologiya Ixtirosi', desc: 'Imkonsiz tuyulgan g‘oyani real ishlaydigan mahsulotga aylantirish', color: '#fbbf24' }
      ];
      let selectedIdx = 0;

      function renderDial() {
        const active = missions[selectedIdx];
        arena.innerHTML = `
          <div class="w-full h-full flex flex-col items-center justify-center p-5 text-center">
            <!-- 4 Interactive Sector Ring -->
            <div class="grid grid-cols-2 gap-3 w-full max-w-lg mb-6">
              ${missions.map((m, i) => `
                <button
                  onclick="window.__selectDialSector(${i})"
                  class="p-4 rounded-2xl border text-left transition-all ${i === selectedIdx ? 'bg-indigo-500/20 border-indigo-400 shadow-lg shadow-indigo-500/20 scale-[1.02]' : 'bg-white/[0.03] border-white/10 hover:border-white/25'}">
                  <div class="flex items-center justify-between mb-1">
                    <span class="w-2.5 h-2.5 rounded-full" style="background:${m.color}"></span>
                    <span class="text-[10px] font-mono text-zinc-400">0${i + 1}</span>
                  </div>
                  <div class="font-display font-bold text-xs sm:text-sm text-white">${m.title}</div>
                  <div class="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">${m.desc}</div>
                </button>
              `).join('')}
            </div>

            <button
              onclick="window.__lockFinalMission()"
              class="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-display font-bold text-sm shadow-xl shadow-indigo-500/25 transition-all active:scale-95">
              «${active.title}» — Missiyani Qulflash →
            </button>
          </div>
        `;
      }

      window.__selectDialSector = function(i) {
        selectedIdx = i;
        renderDial();
      };
      window.__lockFinalMission = function() {
        notify('4 ta o‘yin yakunlandi!', 'success');
        recordGameAnswer(missions[selectedIdx].trait);
      };

      renderDial();
    }

    function computeGameArchetype() {
      const counts = { logic: 0, creative: 0, leadership: 0, builder: 0 };
      appState.gameTraits.forEach(t => { if (counts[t] !== undefined) counts[t]++; });
      let top = 'logic', max = -1;
      for (const [k, v] of Object.entries(counts)) {
        if (v > max) { max = v; top = k; }
      }
      return ARCHETYPES[top];
    }

    function renderGameResultScreen(mount) {
      const arch = computeGameArchetype();
      mount.innerHTML = `
        <section class="flex-1 flex items-center justify-center px-4 py-10 page-view">
          <div class="max-w-lg w-full glass-surface rounded-3xl p-7 sm:p-10 text-center shadow-2xl relative overflow-hidden">
            <div class="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-gradient-to-r ${arch.gradient} opacity-20 blur-3xl pointer-events-none"></div>
            
            <span class="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-white/10 ${arch.textClass} border border-white/10 mb-4">
              ${arch.tag}
            </span>
            <h1 class="font-display text-3xl sm:text-4xl font-extrabold text-white mb-3">${arch.title}</h1>
            <p class="text-xs sm:text-sm text-zinc-300 leading-relaxed mb-8">
              ${arch.desc}
            </p>

            <div class="space-y-3">
              <button onclick="goPage('auth.html', { authMode: 'register' })" class="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-display font-bold text-sm shadow-xl shadow-indigo-500/25 transition-all">
                Shaxsiy saytimni yaratish (8 xonali login/parol) →
              </button>
              <button onclick="startMiniGameSuite()" class="w-full py-2.5 rounded-xl text-xs text-zinc-400 hover:text-white transition-colors">
                O‘yinlarni qayta o‘ynash
              </button>
            </div>
          </div>
        </section>
      `;
    }

    // =========================================================================
    // 6. PAGE 3: auth.html (STRICT 8-CHAR LOGIN & 8-CHAR PASSWORD, NO VERIFICATION)
    // =========================================================================
    function renderAuthPage(mount) {
      const isLogin = appState.authMode === 'login';
      const arch = computeGameArchetype();

      mount.innerHTML = `
        <section class="flex-1 flex items-center justify-center px-4 py-10 page-view">
          <div class="w-full max-w-md glass-surface rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div class="flex items-center justify-between mb-6">
              <button onclick="goPage('index.html')" class="text-xs text-zinc-400 hover:text-white">← Bosh sahifa</button>
              <div class="flex rounded-xl bg-obsidian p-1 border border-white/10">
                <button onclick="goPage('auth.html', { authMode: 'register' })" class="px-3 py-1 rounded-lg text-xs font-medium transition-all ${!isLogin ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}">
                  Yangi sayt
                </button>
                <button onclick="goPage('auth.html', { authMode: 'login' })" class="px-3 py-1 rounded-lg text-xs font-medium transition-all ${isLogin ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'}">
                  Kirish
                </button>
              </div>
            </div>

            ${!isLogin ? `
              <div class="mb-5 p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between">
                <div>
                  <div class="text-[10px] uppercase tracking-wider text-indigo-300">O‘yin natijasi</div>
                  <div class="font-display font-bold text-sm text-white">${arch.title}</div>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] ${arch.textClass}">${arch.tag}</span>
              </div>
            ` : ''}

            <h1 class="font-display text-2xl font-bold text-white mb-1">
              ${isLogin ? 'Portfoliongizga kiring' : 'Shaxsiy sayt ochish'}
            </h1>
            <p class="text-xs text-zinc-400 mb-6">
              Tasdiqlash kodi talab qilinmaydi. Aniq <strong class="text-zinc-200">8 ta belgili login</strong> va <strong class="text-zinc-200">8 ta belgili parol</strong> kiriting.
            </p>

            <form onsubmit="submitStrictAuth(event)" class="space-y-4">
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-xs font-medium text-zinc-300">Login (8 xonali)</label>
                  <span id="cnt-login" class="text-xs font-mono text-zinc-500">0 / 8</span>
                </div>
                <input
                  id="inp-login"
                  type="text"
                  maxlength="8"
                  autocomplete="off"
                  placeholder="Masalan: jasur_01"
                  oninput="updateLenBadge('inp-login', 'cnt-login')"
                  class="w-full px-4 py-3 rounded-2xl bg-obsidian border border-white/10 focus:border-indigo-500 focus:outline-none text-sm font-mono text-white placeholder-zinc-600"
                  required
                />
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-xs font-medium text-zinc-300">Parol (8 xonali)</label>
                  <span id="cnt-pass" class="text-xs font-mono text-zinc-500">0 / 8</span>
                </div>
                <input
                  id="inp-pass"
                  type="password"
                  maxlength="8"
                  placeholder="••••••••"
                  oninput="updateLenBadge('inp-pass', 'cnt-pass')"
                  class="w-full px-4 py-3 rounded-2xl bg-obsidian border border-white/10 focus:border-indigo-500 focus:outline-none text-sm font-mono text-white placeholder-zinc-600"
                  required
                />
              </div>

              <div id="auth-msg-err" class="hidden p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300"></div>

              <button type="submit" id="btn-auth-go" class="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-display font-bold text-sm shadow-lg shadow-indigo-500/25 transition-all">
                ${isLogin ? 'Kirish →' : 'Saytimni ishga tushirish →'}
              </button>
            </form>
          </div>
        </section>
      `;
    }

    window.updateLenBadge = function(inId, badgeId) {
      const len = document.getElementById(inId).value.length;
      const el = document.getElementById(badgeId);
      el.textContent = `${len} / 8`;
      el.className = len === 8 ? 'text-xs font-mono text-emerald-400 font-bold' : 'text-xs font-mono text-zinc-500';
    };

    window.submitStrictAuth = async function(e) {
      e.preventDefault();
      const rawLogin = document.getElementById('inp-login').value.trim();
      const rawPass = document.getElementById('inp-pass').value;
      const errEl = document.getElementById('auth-msg-err');
      const btn = document.getElementById('btn-auth-go');

      if (rawLogin.length !== 8 || rawPass.length !== 8) {
        errEl.textContent = `Login ham, parol ham aniq 8 ta belgi bo‘lishi shart! (Login: ${rawLogin.length}/8, Parol: ${rawPass.length}/8)`;
        errEl.classList.remove('hidden');
        return;
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(rawLogin)) {
        errEl.textContent = 'Login faqat lotin harflari, raqamlar va _ . - belgilaridan iborat bo‘lsin.';
        errEl.classList.remove('hidden');
        return;
      }

      errEl.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Tekshirilmoqda...';

      const username = rawLogin.toLowerCase();
      const found = await lookupUser(username);

      if (appState.authMode === 'login') {
        if (!found || found.password !== rawPass) {
          errEl.textContent = 'Bunday login topilmadi yoki 8 xonali parol noto‘g‘ri.';
          errEl.classList.remove('hidden');
          btn.disabled = false;
          btn.textContent = 'Kirish →';
          return;
        }
        await persistUser(found);
        notify(`Xush kelibsiz, @${found.username}!`, 'success');
        goPage('dashboard.html');
      } else {
        if (found) {
          if (found.password === rawPass) {
            await persistUser(found);
            notify(`Xush kelibsiz, @${found.username}!`, 'success');
            goPage('dashboard.html');
            return;
          }
          errEl.textContent = 'Ushbu 8 xonali login allaqachon band. Boshqa 8 ta belgi tanlang.';
          errEl.classList.remove('hidden');
          btn.disabled = false;
          btn.textContent = 'Saytimni ishga tushirish →';
          return;
        }

        const arch = computeGameArchetype();
        const freshProfile = {
          username,
          password: rawPass,
          archetypeId: arch.id,
          archetypeTitle: arch.title,
          archetypeTag: arch.tag,
          bio: `${arch.title} yo‘nalishida o‘z kelajak karyeramni quryapman.`,
          goals: [],
          photos: [],
          aiReport: null,
          riasecCode: '',
          createdAt: Date.now()
        };
        await persistUser(freshProfile);
        notify('Shaxsiy saytingiz muvaffaqiyatli yaratildi!', 'success');
        goPage('dashboard.html');
      }
    };

    // =========================================================================
    // 7. PAGE 4: dashboard.html (PORTFOLIO, 24H GOALS, GALLERY & BOTTOM BUTTON)
    // =========================================================================
    function renderDashboardPage(mount) {
      const me = appState.currentUser;
      const arch = ARCHETYPES[me.archetypeId] || ARCHETYPES.logic;
      const goals = me.goals || [];
      const photos = me.photos || [];

      mount.innerHTML = `
        <section class="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 page-view">
          <!-- Portfolio Header Card -->
          <div class="glass-surface rounded-3xl p-6 sm:p-8 mb-7 relative overflow-hidden">
            <div class="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-gradient-to-br ${arch.gradient} opacity-15 blur-3xl pointer-events-none"></div>

            <div class="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              <div class="flex items-start sm:items-center gap-4 sm:gap-5">
                <div class="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${arch.gradient} p-[2px] shrink-0">
                  <div class="w-full h-full rounded-2xl bg-obsidian flex items-center justify-center font-display text-2xl sm:text-3xl font-extrabold text-white uppercase">
                    ${esc(me.username.slice(0, 2))}
                  </div>
                </div>
                <div>
                  <div class="flex flex-wrap items-center gap-2 mb-1">
                    <h1 class="font-display text-2xl sm:text-3xl font-bold text-white">@${esc(me.username)}</h1>
                    <span class="px-3 py-1 rounded-full text-xs font-semibold bg-white/10 ${arch.textClass} border border-white/10">
                      ${esc(arch.title)}
                    </span>
                  </div>
                  <p class="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">${esc(me.bio || arch.desc)}</p>
                  <button onclick="document.getElementById('bio-editor').classList.toggle('hidden')" class="mt-2 text-[11px] text-indigo-400 hover:text-indigo-300">
                    ✎ Bio matnini tahrirlash
                  </button>
                  <div id="bio-editor" class="hidden mt-2 flex items-center gap-2 max-w-md">
                    <input id="bio-field" type="text" maxlength="120" value="${esc(me.bio || '')}" class="flex-1 px-3 py-1.5 rounded-xl bg-obsidian border border-white/15 text-xs text-white focus:outline-none focus:border-indigo-500" />
                    <button onclick="saveUserBio()" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-xs font-semibold text-white">Saqlash</button>
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2.5">
                <button onclick="openPublicSiteModal(appState.currentUser)" class="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 transition-all">
                  👁 Boshqalar ko‘zi bilan ko‘rish
                </button>
                <button onclick="goPage('discover.html')" class="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-xs font-bold text-white shadow-lg shadow-indigo-500/20 transition-all">
                  To'liq menni kashf qil →
                </button>
              </div>
            </div>

            ${me.aiReport?.careers?.length ? `
              <div class="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">AI Kasb Tahlili Faol</span>
                  <span class="text-xs text-zinc-300">Eng mos kasb: <strong class="text-white">${esc(me.aiReport.careers[0].title)} (${me.aiReport.careers[0].matchPercent}%)</strong></span>
                </div>
                <button onclick="goPage('discover.html')" class="text-xs text-cyan-400 hover:underline">YouTube video darslarni ko‘rish →</button>
              </div>
            ` : ''}
          </div>

          <!-- Workspace Grid: 24h Goals + Portfolio Gallery -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10">
            <!-- 24-HOUR GOALS -->
            <div class="lg:col-span-5 glass-surface rounded-3xl p-6 flex flex-col">
              <div class="flex items-center justify-between mb-4">
                <div>
                  <h2 class="font-display text-lg font-bold text-white">Kunning Maqsadi</h2>
                  <p class="text-xs text-zinc-400">1 kun (24 soat) ichida bajarilmasa qizil rangga o‘tadi</p>
                </div>
                <span class="px-2.5 py-1 rounded-xl bg-white/5 text-xs font-mono text-zinc-300">
                  ${goals.filter(g => g.done).length}/${goals.length}
                </span>
              </div>

              <form onsubmit="addDailyGoal(event)" class="flex gap-2 mb-5">
                <input id="goal-txt" type="text" maxlength="90" placeholder="Bugungi asosiy maqsadingiz..." class="flex-1 px-4 py-2.5 rounded-2xl bg-obsidian border border-white/10 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm text-white placeholder-zinc-500" required />
                <button type="submit" class="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold text-white shrink-0">
                  + Qo‘shish
                </button>
              </form>

              <div id="goals-feed" class="space-y-3 flex-1">
                ${renderGoalsMarkup(goals)}
              </div>
            </div>

            <!-- PORTFOLIO GALLERY -->
            <div class="lg:col-span-7 glass-surface rounded-3xl p-6 flex flex-col">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 class="font-display text-lg font-bold text-white">Portfolio Galereyasi</h2>
                  <p class="text-xs text-zinc-400">Joylagan rasmlaringiz sizga o‘xshash foydalanuvchilarga ko‘rinadi</p>
                </div>
                <label class="cursor-pointer px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition-all flex items-center gap-2">
                  <span>+ Rasm joylash</span>
                  <input type="file" accept="image/*" onchange="uploadPortfolioImage(event)" class="hidden" />
                </label>
              </div>

              ${photos.length === 0 ? `
                <div class="flex-1 min-h-[240px] rounded-2xl border border-dashed border-white/10 flex flex-col items-center justify-center p-6 text-center">
                  <p class="text-sm font-medium text-zinc-300">Hali rasm joylanmagan</p>
                  <p class="text-xs text-zinc-500 mt-1 max-w-xs">Loyihalaringiz, kitoblaringiz yoki ish jarayoningizdan rasm yuklang.</p>
                </div>
              ` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  ${photos.map((p, i) => `
                    <div class="group rounded-2xl overflow-hidden border border-white/10 bg-obsidian">
                      <img src="${p.url}" alt="${esc(p.caption)}" class="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div class="p-3 flex items-center justify-between gap-2 border-t border-white/5">
                        <span class="text-xs text-zinc-300 truncate">${esc(p.caption)}</span>
                        <button onclick="removePortfolioImage(${i})" class="text-[11px] text-zinc-500 hover:text-rose-400">O‘chirish</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          </div>

          <!-- Prominent Bottom CTA: "Mendeklarni qidirish" -->
          <div class="glass-surface rounded-3xl p-6 sm:p-8 border border-indigo-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 class="font-display text-lg sm:text-xl font-bold text-white">O‘zingizga o‘xshash fikrlaydiganlarni toping</h3>
              <p class="text-xs sm:text-sm text-zinc-400 mt-1">Test va AI tahlili siz bilan bir xil chiqqan haqiqiy foydalanuvchilar saytiga kiring va chat orqali yozishing.</p>
            </div>
            <button onclick="goPage('community.html')" class="w-full sm:w-auto px-7 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-display font-bold text-sm shadow-xl shadow-indigo-500/25 transition-all shrink-0">
              Mendeklarni qidirish →
            </button>
          </div>
        </section>
      `;

      appState.goalInterval = setInterval(() => {
        const feed = document.getElementById('goals-feed');
        if (feed && appState.currentUser) {
          feed.innerHTML = renderGoalsMarkup(appState.currentUser.goals || []);
        }
      }, 1000);
    }

    function renderGoalsMarkup(goals) {
      if (!goals.length) {
        return `<div class="py-10 text-center rounded-2xl border border-dashed border-white/10 text-xs text-zinc-500">Hozircha kunlik maqsad yo‘q.</div>`;
      }
      const DAY_MS = 24 * 60 * 60 * 1000;
      const now = Date.now();

      return goals.map((g, idx) => {
        const left = DAY_MS - (now - g.createdAt);
        const expired = !g.done && left <= 0;

        let cls = 'bg-obsidian/90 border-white/10';
        let badge = '';
        if (g.done) {
          cls = 'bg-emerald-950/35 border-emerald-500/45';
          badge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">✓ Bajarildi</span>`;
        } else if (expired) {
          cls = 'bg-rose-950/45 border-rose-500/70 shadow-lg shadow-rose-950/30';
          badge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/25 text-rose-300 border border-rose-500/40">✕ Bajarilmadi (1 kun o‘tdi)</span>`;
        } else {
          const h = Math.floor(left / 3600000);
          const m = Math.floor((left % 3600000) / 60000);
          const s = Math.floor((left % 60000) / 1000);
          badge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/25">⏱ ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}</span>`;
        }

        return `
          <div class="p-4 rounded-2xl border transition-all ${cls}">
            <div class="flex items-start justify-between gap-2">
              <div class="flex-1">
                <p class="text-xs sm:text-sm font-medium ${g.done ? 'line-through text-emerald-200/80' : expired ? 'text-rose-200' : 'text-zinc-100'}">${esc(g.text)}</p>
                <div class="mt-2">${badge}</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${!g.done && !expired ? `
                  <button onclick="completeGoal(${idx})" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold">Bajarildi</button>
                  <button onclick="fastForwardGoal24h(${idx})" title="24 soat o‘tganini tekshirish" class="px-2 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 text-[10px]">24s test</button>
                ` : ''}
                <button onclick="deleteGoalItem(${idx})" class="p-1.5 text-zinc-500 hover:text-zinc-300 text-xs">✕</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    window.addDailyGoal = async function(e) {
      e.preventDefault();
      const inp = document.getElementById('goal-txt');
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      const goals = [{ text, createdAt: Date.now(), done: false }, ...(appState.currentUser.goals || [])];
      await persistUser({ ...appState.currentUser, goals });
      renderDashboardPage(document.getElementById('page-mount'));
      notify('Kunlik maqsad qo‘shildi (24 soat taymer boshlandi)', 'info');
    };

    window.completeGoal = async function(idx) {
      const goals = [...(appState.currentUser.goals || [])];
      if (Date.now() - goals[idx].createdAt > 86400000) {
        notify('24 soatlik muddat tugagan!', 'error');
        renderDashboardPage(document.getElementById('page-mount'));
        return;
      }
      goals[idx].done = true;
      await persistUser({ ...appState.currentUser, goals });
      renderDashboardPage(document.getElementById('page-mount'));
      notify('Maqsad bajarildi deb belgilandi!', 'success');
    };

    window.fastForwardGoal24h = async function(idx) {
      const goals = [...(appState.currentUser.goals || [])];
      goals[idx].createdAt = Date.now() - (25 * 3600000);
      await persistUser({ ...appState.currentUser, goals });
      renderDashboardPage(document.getElementById('page-mount'));
      notify('24 soat o‘tdi: Maqsad bajarilmadi (qizil holat)', 'error');
    };

    window.deleteGoalItem = async function(idx) {
      const goals = [...(appState.currentUser.goals || [])];
      goals.splice(idx, 1);
      await persistUser({ ...appState.currentUser, goals });
      renderDashboardPage(document.getElementById('page-mount'));
    };

    window.saveUserBio = async function() {
      const bio = document.getElementById('bio-field').value.trim();
      await persistUser({ ...appState.currentUser, bio });
      renderDashboardPage(document.getElementById('page-mount'));
      notify('Bio yangilandi', 'success');
    };

    window.uploadPortfolioImage = function(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 640 / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          const url = canvas.toDataURL('image/jpeg', 0.72);
          const caption = file.name.replace(/\.[^/.]+$/, '').slice(0, 42) || 'Portfolio rasm';
          const photos = [{ url, caption, at: Date.now() }, ...(appState.currentUser.photos || [])].slice(0, 8);
          await persistUser({ ...appState.currentUser, photos });
          renderDashboardPage(document.getElementById('page-mount'));
          notify('Rasm portfoliongizga joylandi!', 'success');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    };

    window.removePortfolioImage = async function(idx) {
      const photos = [...(appState.currentUser.photos || [])];
      photos.splice(idx, 1);
      await persistUser({ ...appState.currentUser, photos });
      renderDashboardPage(document.getElementById('page-mount'));
      notify('Rasm o‘chirildi', 'info');
    };

    // =========================================================================
    // 8. PAGE 5: discover.html ("To'liq menni kashf qil" + GEMINI AI + YOUTUBE)
    // =========================================================================
    function renderDiscoverPage(mount) {
      const me = appState.currentUser;

      if (me.aiReport && !appState.retakeDeep) {
        const rep = me.aiReport;
        mount.innerHTML = `
          <section class="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 page-view">
            <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <span class="text-xs font-mono uppercase tracking-wider text-cyan-400">discover.html • Pathly AI Kasbiy Diagnostika</span>
                <h1 class="font-display text-2xl sm:text-3xl font-bold text-white mt-1">Sizning To‘liq Kasbiy Xaritangiz</h1>
              </div>
              <button onclick="appState.retakeDeep = true; appState.deepStep = 0; appState.deepCodes = []; renderDiscoverPage(document.getElementById('page-mount'))" class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300">
                Testni qayta topshirish
              </button>
            </div>

            <!-- Psychological Summary -->
            <div class="glass-surface rounded-3xl p-6 sm:p-8 mb-6 border-indigo-500/30">
              <h2 class="font-display text-lg font-bold text-white mb-2">AI Psixologik va Salohiyat Tahlili</h2>
              <p class="text-sm text-zinc-300 leading-relaxed">${esc(rep.summary)}</p>
              <div class="mt-4 flex flex-wrap gap-2">
                ${(rep.strengths || []).map(s => `<span class="px-3 py-1 rounded-full text-xs bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">${esc(s)}</span>`).join('')}
              </div>
            </div>

            <!-- Top Matching Careers -->
            <h3 class="font-display text-xl font-bold text-white mb-4">Sizga Eng Mos Tushadigan Kasblar Ro‘yxati</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              ${(rep.careers || []).map(c => `
                <div class="glass-tile rounded-3xl p-6 flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between mb-3">
                      <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-mono text-xs font-bold">${c.matchPercent}% moslik</span>
                      <span class="text-[11px] text-zinc-500">${esc(c.category || 'Zamonaviy kasb')}</span>
                    </div>
                    <h4 class="font-display text-lg font-bold text-white mb-2">${esc(c.title)}</h4>
                    <p class="text-xs text-zinc-400 leading-relaxed mb-4">${esc(c.whyFit)}</p>
                  </div>
                  <div class="pt-3 border-t border-white/10 text-xs">
                    <span class="text-zinc-500">Yo‘l xaritasi: </span>
                    <span class="text-cyan-300 font-medium">${esc(c.roadmap)}</span>
                  </div>
                </div>
              `).join('')}
            </div>

            <!-- AI YouTube Video Recommendations -->
            <div class="glass-surface rounded-3xl p-6 sm:p-8">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h3 class="font-display text-xl font-bold text-white">O‘rganishni Boshlash Uchun AI YouTube Tavsiyalari</h3>
                  <p class="text-xs text-zinc-400 mt-0.5">Kasbingizga oid eng foydali darslik va kurslar</p>
                </div>
                <span class="px-3 py-1 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">▶ YouTube AI</span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${(rep.youtubeVideos || []).map(v => {
                  const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(v.query || v.title)}`;
                  return `
                    <a href="${ytUrl}" target="_blank" rel="noopener noreferrer" class="glass-tile rounded-2xl p-4 flex items-start gap-4 group">
                      <div class="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold shrink-0 group-hover:bg-rose-500 group-hover:text-white transition-colors">
                        ▶
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="text-xs sm:text-sm font-bold text-white group-hover:text-cyan-300 transition-colors mb-1">${esc(v.title)}</div>
                        <div class="text-[11px] text-indigo-300 mb-1">Kanal / Yo‘nalish: ${esc(v.channel || 'Top Educational')}</div>
                        <p class="text-[11px] text-zinc-400 line-clamp-2 mb-2">${esc(v.benefit)}</p>
                        <span class="text-[11px] font-semibold text-cyan-400">YouTube’da ochish ↗</span>
                      </div>
                    </a>
                  `;
                }).join('')}
              </div>
            </div>
          </section>
        `;
        return;
      }

      if (appState.isAnalyzing) {
        mount.innerHTML = `
          <section class="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center page-view">
            <div class="w-16 h-16 rounded-3xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center mb-6">
              <div class="w-7 h-7 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <h2 class="font-display text-2xl font-bold text-white mb-2">Pathly AI sizning javoblaringizni tahlil qilmoqda...</h2>
            <p class="text-xs sm:text-sm text-zinc-400 max-w-md">Eng mos kasblar ro‘yxati va o‘rganishni boshlash uchun YouTube darsliklari saralanmoqda.</p>
          </section>
        `;
        return;
      }

      const qItem = DEEP_QUESTIONS[appState.deepStep];
      const pct = ((appState.deepStep + 1) / DEEP_QUESTIONS.length) * 100;

      mount.innerHTML = `
        <section class="max-w-3xl mx-auto w-full px-4 sm:px-6 py-10 page-view">
          <div class="mb-6">
            <div class="flex items-center justify-between text-xs font-mono text-cyan-400 mb-2">
              <span>TO'LIQ MENNI KASHF QIL • SAVOL ${appState.deepStep + 1} / ${DEEP_QUESTIONS.length}</span>
              <span>${Math.round(pct)}%</span>
            </div>
            <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300" style="width: ${pct}%"></div>
            </div>
          </div>

          <div class="glass-surface rounded-3xl p-6 sm:p-10 shadow-2xl">
            <h1 class="font-display text-xl sm:text-2xl font-bold text-white mb-6 leading-snug">${qItem.q}</h1>
            <div class="space-y-3">
              ${qItem.opts.map(o => `
                <button onclick="answerDeepStep('${o.c}')" class="w-full glass-tile text-left p-4 sm:p-5 rounded-2xl flex items-center justify-between gap-4 group">
                  <span class="text-xs sm:text-sm font-medium text-zinc-200 group-hover:text-white">${o.t}</span>
                  <span class="w-7 h-7 rounded-lg bg-white/5 group-hover:bg-indigo-500 text-zinc-400 group-hover:text-white flex items-center justify-center text-xs transition-colors shrink-0">→</span>
                </button>
              `).join('')}
            </div>
            ${appState.deepStep > 0 ? `
              <div class="mt-6 pt-4 border-t border-white/5">
                <button onclick="appState.deepStep--; renderDiscoverPage(document.getElementById('page-mount'))" class="text-xs text-zinc-400 hover:text-white">← Oldingi savol</button>
              </div>
            ` : ''}
          </div>
        </section>
      `;
    }

    window.answerDeepStep = async function(code) {
      appState.deepCodes[appState.deepStep] = code;
      if (appState.deepStep < DEEP_QUESTIONS.length - 1) {
        appState.deepStep++;
        renderDiscoverPage(document.getElementById('page-mount'));
      } else {
        await generateGeminiCareerReport();
      }
    };

    async function generateGeminiCareerReport() {
      appState.isAnalyzing = true;
      renderDiscoverPage(document.getElementById('page-mount'));

      const me = appState.currentUser;
      const codeStr = appState.deepCodes.join('');
      const prompt = `Foydalanuvchi: @${me.username}.
Dastlabki 4-o'yin arxetipi: ${me.archetypeTitle}.
Chuqur RIASEC javob kodi: ${codeStr}.

O'zbek tilida chuqur, samimiy va amaliy kasbiy tahlil ber:
- "summary": 3-4 gaplik psixologik va qobiliyat tahlili.
- "strengths": 4 ta asosiy kuchli jihat.
- "careers": 4 ta eng mos keladigan zamonaviy kasb (title, matchPercent, category, whyFit, roadmap).
- "youtubeVideos": Ushbu kasblarni o'rganishni boshlash uchun 4 ta aniq YouTube video/kurs tavsiyasi (title, channel, query, benefit).`;

      let aiData = null;
      try {
        const apiKey = "";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
        const payload = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                summary: { type: "STRING" },
                strengths: { type: "ARRAY", items: { type: "STRING" } },
                careers: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      title: { type: "STRING" },
                      matchPercent: { type: "NUMBER" },
                      category: { type: "STRING" },
                      whyFit: { type: "STRING" },
                      roadmap: { type: "STRING" }
                    }
                  }
                },
                youtubeVideos: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    properties: {
                      title: { type: "STRING" },
                      channel: { type: "STRING" },
                      query: { type: "STRING" },
                      benefit: { type: "STRING" }
                    }
                  }
                }
              }
            }
          }
        };

        for (let i = 0; i < 3; i++) {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const json = await res.json();
            const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (txt) {
              aiData = JSON.parse(txt);
              break;
            }
          }
          await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
        }
      } catch (e) {}

      if (!aiData) {
        aiData = buildOfflineCareerReport(appState.deepCodes);
      }

      appState.isAnalyzing = false;
      appState.retakeDeep = false;
      await persistUser({ ...me, aiReport: aiData, riasecCode: codeStr });
      renderDiscoverPage(document.getElementById('page-mount'));
      notify('AI kasb tahlili va YouTube tavsiyalar tayyor!', 'success');
    }

    function buildOfflineCareerReport(codes) {
      const counts = codes.reduce((a, c) => { a[c] = (a[c] || 0) + 1; return a; }, {});
      const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'I';

      const bank = {
        I: {
          summary: 'Sizda tizimli tahlil, mantiqiy fikrlash va murakkab muammolarning tub ildizini topish qobiliyati juda kuchli. Texnologiyalar va ma’lumotlar bilan chuqur ishlash sizga tabiiy zavq beradi.',
          strengths: ['Algoritmik tafakkur', 'Chuqur fokus', 'Tizim arxitekturasi', 'Analitika'],
          careers: [
            { title: 'AI & Machine Learning Muhandisi', matchPercent: 97, category: 'Sun’iy Intellekt', whyFit: 'Mantiqiy tahlil va modellashtirish qobiliyatingiz AI sohasiga juda mos.', roadmap: 'Python, matematika asoslari va neyron tarmoqlarni o‘rganing.' },
            { title: 'Full-Stack Web Arxitektor', matchPercent: 93, category: 'Dasturlash', whyFit: 'Noldan mukammal ishlaydigan raqamli tizimlar qura olasiz.', roadmap: 'JavaScript, TypeScript, React va Backend arxitekturasini o‘zlashtiring.' },
            { title: 'Kiberxavfsizlik Mutaxassisi', matchPercent: 89, category: 'Axborot Xavfsizligi', whyFit: 'Tizimlardagi zaif nuqtalarni mantiqan tez topasiz.', roadmap: 'Tarmoq protokollari va Linux tizimlarini chuqur o‘rganing.' },
            { title: 'Data Scientist', matchPercent: 87, category: 'Ma’lumotlar Fani', whyFit: 'Raqamlar ortidagi yashirin qonuniyatlarni ko‘ra olasiz.', roadmap: 'SQL, Python Pandas va statistika bo‘yicha loyihalar qiling.' }
          ],
          youtubeVideos: [
            { title: 'Harvard CS50 — Dasturlash va Kompyuter Fanlari Asoslari', channel: 'CS50 / FreeCodeCamp', query: 'Harvard CS50 full course', benefit: 'Dasturlash olamiga eng mustahkam mantiqiy poydevor beradi.' },
            { title: 'Python va Sun’iy Intellekt noldan darslar', channel: 'Sariq Dev / Mohirdev', query: 'Python darslari o‘zbek tilida Sariq Dev', benefit: 'O‘zbek tilida tushunarli tarzda dasturlashni boshlaysiz.' },
            { title: 'Tizim Dizayni (System Design) qanday ishlaydi?', channel: 'ByteByteGo', query: 'System design fundamentals ByteByteGo', benefit: 'Katta ilovalarning ichki arxitekturasini tushunasiz.' },
            { title: 'AI va Machine Learning yo‘l xaritasi', channel: 'DeepLearningAI', query: 'Machine learning roadmap for beginners', benefit: 'AI muhandisi bo‘lish uchun aniq bosqichlarni ko‘rsatadi.' }
          ]
        },
        A: {
          summary: 'Sizda kuchli vizual tasavvur, estetik did va noodatiy g‘oyalar yaratish qobiliyati bor. Oddiy g‘oyalarga hayot va joziba bera olishingiz sizni raqamli dizayn va kreativ sohalarda yetakchiga aylantiradi.',
          strengths: ['Vizual did', 'UI/UX tafakkur', 'Kreativ innovatsiya', 'Brending'],
          careers: [
            { title: 'Product & UI/UX Dizayner', matchPercent: 96, category: 'Raqamli Dizayn', whyFit: 'Foydalanuvchi qulayligi va estetikani birlashtira olasiz.', roadmap: 'Figma, dizayn tizimlari va prototiplashni o‘rganing.' },
            { title: '3D Motion & Creative Developer', matchPercent: 92, category: '3D & Web', whyFit: 'Interaktiv animatsiyalar va zamonaviy veb-tajribalar yaratishga moyilsiz.', roadmap: 'Blender 3D va zamonaviy veb-animatsiyalarni sinab ko‘ring.' },
            { title: 'Brend Strateg & Art Direktor', matchPercent: 89, category: 'Kreativ Sanoat', whyFit: 'Kompaniyalar uchun unutilmas vizual qiyofa yarata olasiz.', roadmap: 'Tipografika, rang psixologiyasi va brendbuklar tuzing.' },
            { title: 'Kontent va Media Prodyuser', matchPercent: 86, category: 'Raqamli Media', whyFit: 'Hikoyalarni vizual formatda ta’sirli yetkazib bera olasiz.', roadmap: 'Montaj, ssenariy va vizual storytelling texnikalarini o‘rganing.' }
          ],
          youtubeVideos: [
            { title: 'Figma UI/UX Dizayn to‘liq amaliy kurs', channel: 'Flux Academy / Uzbek Design', query: 'Figma UI UX design full course', benefit: 'Zamonaviy ilova va saytlar dizaynini noldan yaratishni o‘rgatadi.' },
            { title: 'Grafik Dizayn va Kompozitsiya Qoidalari', channel: 'The Futur', query: 'Graphic design fundamentals The Futur', benefit: 'Professional vizual did va ranglar uyg‘unligini shakllantiradi.' },
            { title: 'Blender 3D — Noldan birinchi 3D sahnagacha', channel: 'Blender Guru', query: 'Blender beginner tutorial', benefit: '3D modellashtirish va vizualizatsiyani oson o‘rgatadi.' },
            { title: 'Kuchli Dizayn Portfolioni qanday qurish kerak?', channel: 'Mizko', query: 'How to build a UI UX portfolio', benefit: 'Ilk xalqaro mijozlar va ish takliflarini olishga yordam beradi.' }
          ]
        },
        S: {
          summary: 'Siz odamlar bilan tez til topisha oladigan, jamoani ruhlantiradigan va boshqalarning o‘sishiga hissa qo‘shadigan yuqori ijtimoiy intellekt egasisiz.',
          strengths: ['Empatiya & Muloqot', 'Jamoa liderligi', 'Mahsulot boshqaruvi', 'Mentorlik'],
          careers: [
            { title: 'Product Manager (Mahsulot Menejer)', matchPercent: 96, category: 'IT Boshqaruv', whyFit: 'Dasturchilar, dizaynerlar va foydalanuvchilarni birlashtira olasiz.', roadmap: 'Agile/Scrum, foydalanuvchi tahlili va MVP boshqaruvini o‘rganing.' },
            { title: 'EdTech & Ta’lim Loyihalari Asoschisi', matchPercent: 92, category: 'Ta’lim Innovatsiyasi', whyFit: 'Yoshlarga bilim va yo‘nalish berish sizga katta energiya beradi.', roadmap: 'Onlayn ta’lim platformalari va hamjamiyat qurishni boshlang.' },
            { title: 'HR Tech & Talent Partner', matchPercent: 88, category: 'Inson Kapitali', whyFit: 'Har bir insonning yashirin qobiliyatini tez payqaysiz.', roadmap: 'Zamonaviy rekruting va jamoa madaniyati asoslarini o‘rganing.' },
            { title: 'Jamoatchilik va Hamjamiyat Lideri', matchPercent: 85, category: 'Kommuniti', whyFit: 'Katta auditoriyani umumiy g‘oya atrofida birlashtira olasiz.', roadmap: 'Tadbirlar va raqamli hamjamiyat boshqaruvini yo‘lga qo‘ying.' }
          ],
          youtubeVideos: [
            { title: 'Product Management asoslari noldan', channel: 'Product School', query: 'Product management for beginners', benefit: 'IT mahsulotlarni qanday boshqarish va rivojlantirishni tushuntiradi.' },
            { title: 'Liderlik va Samarali Muloqot Psixologiyasi', channel: 'TED / Simon Sinek', query: 'Simon Sinek leadership communication', benefit: 'Jamoani ilhomlantirish va ishonch qozonish sirlari.' },
            { title: 'Agile va Scrum amaliyotda qanday ishlaydi?', channel: 'Atlassian', query: 'Agile and Scrum explained', benefit: 'Zamonaviy IT jamoalarning ish tizimini o‘rgatadi.' },
            { title: 'Ta’lim va Startap hamjamiyatini qurish', channel: 'Y Combinator', query: 'How to build a community startup', benefit: 'Odamlar sevadigan loyiha yaratish bo‘yicha maslahatlar.' }
          ]
        },
        E: {
          summary: 'Sizda tadbirkorlik shijoati, bozor imkoniyatlarini tez ilg‘ash va g‘oyalarni real natijaga aylantirish qobiliyati ustunlik qiladi.',
          strengths: ['Tadbirkorlik', 'Strategik o‘sish', 'Muzokara', 'Tezkor qaror'],
          careers: [
            { title: 'Texnologik Startap Asoschisi (Founder)', matchPercent: 97, category: 'Tadbirkorlik', whyFit: 'Muammolarni ko‘rib, ularni biznes yechimga aylantira olasiz.', roadmap: 'Lean Startup metodologiyasi va birinchi MVP yaratishni boshlang.' },
            { title: 'Growth Marketing Strategist', matchPercent: 93, category: 'Raqamli Biznes', whyFit: 'Mahsulotni tez o‘stirish va mijozlar oqimini yaratishga ustasiz.', roadmap: 'Raqamli analitika, reklama voronkalari va brend o‘sishini o‘rganing.' },
            { title: 'Biznes Rivojlantirish Menejeri (BDM)', matchPercent: 89, category: 'Korporativ O‘sish', whyFit: 'Yangi hamkorliklar va kelishuvlarni muvaffaqiyatli amalga oshirasiz.', roadmap: 'B2B muzokaralar va strategik rejalashtirishni o‘zlashtiring.' },
            { title: 'Venture & Startap Tahlilchi', matchPercent: 86, category: 'Investitsiya', whyFit: 'Istiqbolli loyihalarni boshqalardan oldin seza olasiz.', roadmap: 'Startap baholash va moliya modellashtirishni o‘rganing.' }
          ],
          youtubeVideos: [
            { title: 'Y Combinator Startup School — Startapni noldan qurish', channel: 'Y Combinator', query: 'Y Combinator Startup School', benefit: 'Dunyoning eng kuchli startap asoschilaridan amaliy darslar.' },
            { title: 'MVP yaratish va g‘oyani bozorda tekshirish', channel: 'Slidebean', query: 'How to build an MVP startup', benefit: 'Katta xarajatsiz ilk mijozlarni topishni o‘rgatadi.' },
            { title: 'Growth Marketing va Mijoz Jalb Qilish', channel: 'HubSpot Marketing', query: 'Growth marketing strategy for startups', benefit: 'Loyihani tizimli kengaytirish usullari.' },
            { title: 'Investorlar oldida taqdimot (Pitching) san’ati', channel: 'Y Combinator', query: 'How to pitch your startup', benefit: 'G‘oyangizga investitsiya va hamkorlar jalb qilish ko‘nikmasi.' }
          ]
        }
      };
      return bank[top] || bank.I;
    }

    // =========================================================================
    // 9. PAGE 6: community.html ("Mendeklarni qidirish" REAL MATCHING & LIVE CHAT)
    // =========================================================================
    function renderCommunityPage(mount = document.getElementById('page-mount')) {
      if (!mount) return;
      const me = appState.currentUser;

      // Strictly REAL users only (excluding self)
      const peers = appState.allUsers
        .filter(u => u.username && u.username !== me.username)
        .map(u => {
          let sim = 52;
          if (u.archetypeId === me.archetypeId) sim += 34;
          if (me.riasecCode && u.riasecCode) {
            const matches = [...me.riasecCode].filter(c => u.riasecCode.includes(c)).length;
            sim += Math.min(13, matches * 2);
          } else if (me.aiReport && u.aiReport) {
            sim += 10;
          }
          return { ...u, similarity: Math.min(99, sim) };
        })
        .sort((a, b) => b.similarity - a.similarity);

      mount.innerHTML = `
        <section class="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 page-view">
          <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <span class="text-xs font-mono uppercase tracking-wider text-cyan-400">community.html • Haqiqiy Foydalanuvchilar Tarmog‘i</span>
              <h1 class="font-display text-2xl sm:text-3xl font-bold text-white mt-1">Mendeklarni Qidirish</h1>
              <p class="text-xs sm:text-sm text-zinc-400 mt-1">Test va AI tahlili sizga o‘xshash real foydalanuvchilarning saytiga kiring va jonli chat orqali suhbatlashing.</p>
            </div>
            <div class="px-3.5 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs text-zinc-300">
              Siz: <strong class="text-indigo-300">${esc(me.archetypeTitle)}</strong>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <!-- LEFT: REAL MATCHED USERS -->
            <div class="lg:col-span-6 space-y-4">
              ${peers.length === 0 ? `
                <div class="glass-surface rounded-3xl p-8 text-center">
                  <div class="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-cyan-400 mx-auto mb-4 text-xl">✦</div>
                  <h3 class="font-display text-lg font-bold text-white mb-2">Hozircha boshqa haqiqiy foydalanuvchi ro‘yxatdan o‘tmagan</h3>
                  <p class="text-xs sm:text-sm text-zinc-400 leading-relaxed mb-5">
                    Pathly’da soxta foydalanuvchilar yo‘q. Do‘stingizni taklif qiling yoki «Chiqish» orqali ikkinchi real akkaunt ochib, o‘zaro moslik va chatni jonli sinab ko‘ring!
                  </p>
                  <button onclick="logoutUser()" class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white">
                    Yangi akkaunt ochib sinash →
                  </button>
                </div>
              ` : peers.map(p => {
                const arch = ARCHETYPES[p.archetypeId] || ARCHETYPES.logic;
                const active = appState.chatPartner?.username === p.username;
                return `
                  <div class="glass-tile rounded-3xl p-5 ${active ? 'border-indigo-500/70 bg-indigo-950/20' : ''}">
                    <div class="flex items-center justify-between gap-3">
                      <div class="flex items-center gap-3.5">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${arch.gradient} p-[1.5px] shrink-0">
                          <div class="w-full h-full rounded-2xl bg-obsidian flex items-center justify-center font-display font-bold text-sm text-white uppercase">
                            ${esc(p.username.slice(0, 2))}
                          </div>
                        </div>
                        <div>
                          <div class="flex items-center gap-2">
                            <h3 class="font-display font-bold text-base text-white">@${esc(p.username)}</h3>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                              ${p.similarity}% o‘xshashlik
                            </span>
                          </div>
                          <div class="text-xs ${arch.textClass} font-medium mt-0.5">${esc(p.archetypeTitle)}</div>
                        </div>
                      </div>
                    </div>

                    <p class="text-xs text-zinc-400 mt-3 line-clamp-2">${esc(p.bio || '')}</p>

                    ${p.aiReport?.careers?.[0] ? `
                      <div class="mt-3 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5 text-[11px] text-zinc-300">
                        AI Kasb: <strong class="text-white">${esc(p.aiReport.careers[0].title)}</strong>
                      </div>
                    ` : ''}

                    <div class="mt-4 pt-3 border-t border-white/5 flex items-center gap-2.5">
                      <button onclick='openPublicSiteModal(${JSON.stringify(p).replace(/'/g, "&#39;")})' class="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 transition-all">
                        Saytiga kirish
                      </button>
                      <button onclick="startPeerChat('${esc(p.username)}')" class="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-all">
                        💬 Chat orqali yozish
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <!-- RIGHT: REAL-TIME 1-ON-1 CHAT -->
            <div class="lg:col-span-6 glass-surface rounded-3xl p-5 sm:p-6 flex flex-col min-h-[460px] max-h-[640px]">
              ${!appState.chatPartner ? `
                <div class="flex-1 flex flex-col items-center justify-center text-center p-6">
                  <div class="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-zinc-400 mb-3 text-lg">💬</div>
                  <h3 class="font-display text-base font-bold text-white">Jonli Suhbat Xonasi</h3>
                  <p class="text-xs text-zinc-400 mt-1 max-w-xs">Chap tomondan o‘zingizga o‘xshash foydalanuvchini tanlang va suhbat boshlang.</p>
                </div>
              ` : `
                <div class="pb-4 border-b border-white/10 flex items-center justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center font-display font-bold text-xs text-indigo-300 uppercase">
                      ${esc(appState.chatPartner.username.slice(0, 2))}
                    </div>
                    <div>
                      <div class="font-display font-bold text-sm text-white">@${esc(appState.chatPartner.username)}</div>
                      <div class="text-[11px] text-zinc-400">${esc(appState.chatPartner.archetypeTitle)}</div>
                    </div>
                  </div>
                  <button onclick='openPublicSiteModal(${JSON.stringify(appState.chatPartner).replace(/'/g, "&#39;")})' class="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] text-zinc-300">
                    Saytiga kirish
                  </button>
                </div>

                <div id="live-chat-scroll" class="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
                  ${renderChatBubbles()}
                </div>

                <form onsubmit="sendLiveChat(event)" class="pt-3 border-t border-white/10 flex gap-2">
                  <input id="live-chat-input" type="text" maxlength="300" autocomplete="off" placeholder="Xabar yozing..." class="flex-1 px-4 py-2.5 rounded-2xl bg-obsidian border border-white/10 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm text-white placeholder-zinc-500" required />
                  <button type="submit" class="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold text-white">
                    Yuborish
                  </button>
                </form>
              `}
            </div>
          </div>
        </section>
      `;

      const sc = document.getElementById('live-chat-scroll');
      if (sc) sc.scrollTop = sc.scrollHeight;
    }

    function renderChatBubbles() {
      if (!appState.chatMessages.length) {
        return `<div class="text-center text-xs text-zinc-500 py-12">Suhbatni birinchi bo‘lib boshlang!</div>`;
      }
      const me = appState.currentUser.username;
      return appState.chatMessages.map(m => {
        const mine = m.sender === me;
        const tm = new Date(m.ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `
          <div class="flex ${mine ? 'justify-end' : 'justify-start'}">
            <div class="max-w-[78%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm ${mine ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-white/10 text-zinc-100 rounded-bl-sm'}">
              <p class="leading-relaxed break-words">${esc(m.text)}</p>
              <div class="text-[10px] mt-1 opacity-65 text-right">${tm}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    window.startPeerChat = function(peerName) {
      const peer = appState.allUsers.find(u => u.username === peerName);
      if (!peer) return;
      appState.chatPartner = peer;
      appState.chatMessages = [];

      const room = [appState.currentUser.username, peer.username].sort().join('__');
      if (appState.unsubChat) appState.unsubChat();

      if (cloudConnected && db && fbUser) {
        const msgsRef = collection(db, 'artifacts', appId, 'public', 'data', `pathly_v2_chat_${room}`);
        appState.unsubChat = onSnapshot(msgsRef, (snap) => {
          const arr = [];
          snap.forEach(d => arr.push(d.data()));
          arr.sort((a, b) => (a.ts || 0) - (b.ts || 0));
          appState.chatMessages = arr;
          if (appState.currentPage === 'community.html') renderCommunityPage();
        }, () => {});
      }
      renderCommunityPage();
    };

    window.sendLiveChat = async function(e) {
      e.preventDefault();
      const inp = document.getElementById('live-chat-input');
      const text = inp.value.trim();
      if (!text || !appState.chatPartner) return;
      inp.value = '';

      const msg = {
        sender: appState.currentUser.username,
        receiver: appState.chatPartner.username,
        text,
        ts: Date.now()
      };
      appState.chatMessages.push(msg);
      renderCommunityPage();

      if (cloudConnected && db && fbUser) {
        try {
          const room = [appState.currentUser.username, appState.chatPartner.username].sort().join('__');
          const msgsRef = collection(db, 'artifacts', appId, 'public', 'data', `pathly_v2_chat_${room}`);
          await addDoc(msgsRef, msg);
        } catch (err) {}
      }
    };

    // =========================================================================
    // 10. PUBLIC PORTFOLIO VISITOR MODAL (VISIT OTHER USERS' WEBSITES)
    // =========================================================================
    window.openPublicSiteModal = function(user) {
      const modal = document.getElementById('modal-layer');
      const arch = ARCHETYPES[user.archetypeId] || ARCHETYPES.logic;
      const goals = user.goals || [];
      const photos = user.photos || [];

      modal.innerHTML = `
        <div class="glass-surface rounded-3xl max-w-3xl w-full p-6 sm:p-8 relative my-8 border border-white/15 shadow-2xl pop-item">
          <button onclick="closeModalLayer()" class="absolute top-5 right-5 w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center text-sm">✕</button>

          <div class="flex items-center gap-4 mb-6">
            <div class="w-16 h-16 rounded-2xl bg-gradient-to-br ${arch.gradient} p-[2px]">
              <div class="w-full h-full rounded-2xl bg-obsidian flex items-center justify-center font-display text-2xl font-bold text-white uppercase">
                ${esc(user.username.slice(0, 2))}
              </div>
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="font-display text-2xl font-bold text-white">@${esc(user.username)}</h2>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/10 ${arch.textClass}">${esc(arch.title)}</span>
              </div>
              <p class="text-xs sm:text-sm text-zinc-400 mt-1">${esc(user.bio || arch.desc)}</p>
            </div>
          </div>

          ${user.aiReport?.careers?.length ? `
            <div class="mb-6 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/25">
              <div class="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold mb-2">AI Tavsiya Qilgan Kasblar</div>
              <div class="flex flex-wrap gap-2">
                ${user.aiReport.careers.map(c => `
                  <span class="px-3 py-1 rounded-xl bg-obsidian border border-white/10 text-xs text-white">
                    ${esc(c.title)} <span class="text-emerald-400 font-mono">(${c.matchPercent}%)</span>
                  </span>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="mb-6">
            <h3 class="font-display text-sm font-bold text-white mb-3">Kunlik Maqsadlari</h3>
            ${!goals.length ? `<p class="text-xs text-zinc-500">Maqsadlar kiritilmagan.</p>` : `
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${goals.map(g => {
                  const exp = !g.done && (Date.now() - g.createdAt > 86400000);
                  const cls = g.done ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200' : exp ? 'border-rose-500/50 bg-rose-950/35 text-rose-200' : 'border-white/10 bg-obsidian text-zinc-300';
                  return `<div class="p-3 rounded-xl border text-xs ${cls}"><div class="font-medium">${esc(g.text)}</div><div class="text-[10px] opacity-80 mt-1">${g.done ? '✓ Bajarildi' : exp ? '✕ Bajarilmadi' : '⏱ Jarayonda'}</div></div>`;
                }).join('')}
              </div>
            `}
          </div>

          <div>
            <h3 class="font-display text-sm font-bold text-white mb-3">Galereya (${photos.length})</h3>
            ${!photos.length ? `<p class="text-xs text-zinc-500">Rasmlar joylanmagan.</p>` : `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                ${photos.map(p => `
                  <div class="rounded-xl overflow-hidden border border-white/10 bg-obsidian">
                    <img src="${p.url}" alt="${esc(p.caption)}" class="w-full h-32 object-cover" />
                    <div class="p-2 text-[11px] text-zinc-400 truncate">${esc(p.caption)}</div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          ${user.username !== appState.currentUser?.username ? `
            <div class="mt-6 pt-4 border-t border-white/10 flex justify-end">
              <button onclick="closeModalLayer(); startPeerChat('${esc(user.username)}')" class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white">
                💬 Chat orqali yozish
              </button>
            </div>
          ` : ''}
        </div>
      `;
      modal.classList.remove('hidden');
    };

    window.closeModalLayer = function() {
      document.getElementById('modal-layer').classList.add('hidden');
    };

    // =========================================================================
    // 11. SEPARATE HTML FILES EXPORTER (DOWNLOAD STANDALONE .HTML FILES)
    // =========================================================================
    window.openSeparateFilesExporter = function() {
      const modal = document.getElementById('modal-layer');
      const files = [
        { name: 'index.html', desc: 'Kirish ekrani («Kirish» + kursorni quvuvchi «Men nimaga qiziqaman ?»)' },
        { name: 'game-quiz.html', desc: '4 ta interaktiv mini-o‘yin orqali shaxsiyat diagnostikasi' },
        { name: 'auth.html', desc: '8 xonali login va 8 xonali parol orqali ro‘yxatdan o‘tish' },
        { name: 'dashboard.html', desc: 'Shaxsiy portfolio, 24 soatlik maqsadlar va rasm galereyasi' },
        { name: 'discover.html', desc: '«To‘liq menni kashf qil» AI kasb tahlili va YouTube videolar' },
        { name: 'community.html', desc: '«Mendeklarni qidirish» haqiqiy foydalanuvchilar va jonli chat' },
        { name: 'app.js', desc: 'Barcha sahifalar uchun umumiy Firebase, AI va o‘yin dvigateli' }
      ];

      modal.innerHTML = `
        <div class="glass-surface rounded-3xl max-w-xl w-full p-6 sm:p-8 relative border border-white/15 shadow-2xl pop-item">
          <button onclick="closeModalLayer()" class="absolute top-5 right-5 w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center text-sm">✕</button>
          <h2 class="font-display text-xl font-bold text-white mb-1">Alohida HTML Fayllar Arxitekturasi</h2>
          <p class="text-xs text-zinc-400 mb-5">Istalgan sahifani alohida .html fayl sifatida kompyuteringizga yuklab olishingiz mumkin:</p>

          <div class="space-y-2.5 mb-5">
            ${files.map(f => `
              <div class="p-3.5 rounded-2xl bg-obsidian border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div class="font-mono text-xs font-bold text-cyan-400">${f.name}</div>
                  <div class="text-[11px] text-zinc-400">${f.desc}</div>
                </div>
                <button onclick="downloadStandalonePage('${f.name}')" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shrink-0">
                  Yuklab olish
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      modal.classList.remove('hidden');
    };

    window.downloadStandalonePage = function(fileName) {
      const fullHtml = document.documentElement.outerHTML;
      let content = fullHtml;
      if (fileName !== 'app.js' && fileName !== 'index.html') {
        content = fullHtml.replace("goPage('index.html')", `goPage('${fileName}')`);
      }
      const blob = new Blob([fileName === 'app.js' ? document.querySelector('script[type="module"]').textContent : '<!DOCTYPE html>\n' + content], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(a.href);
      notify(`${fileName} yuklab olindi!`, 'success');
    };

    // =========================================================================
    // 12. INTERACTIVE CONSTELLATION BACKGROUND
    // =========================================================================
    function initConstellation() {
      const canvas = document.getElementById('bg-constellation');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let w, h, nodes = [], mx = -999, my = -999;

      function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
      }
      window.addEventListener('resize', resize);
      window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
      resize();

      for (let i = 0; i < 45; i++) {
        nodes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          r: Math.random() * 1.5 + 0.6
        });
      }

      function draw() {
        ctx.clearRect(0, 0, w, h);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;

          const dMouse = Math.hypot(n.x - mx, n.y - my);
          if (dMouse < 150) {
            ctx.strokeStyle = `rgba(99, 102, 241, ${(1 - dMouse / 150) * 0.25})`;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(mx, my);
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
        }
        requestAnimationFrame(draw);
      }
      draw();
    }

    // =========================================================================
    // 13. BOOTSTRAP
    // =========================================================================
    window.addEventListener('load', async () => {
      initConstellation();
      await initCloud();

      const saved = sessionStorage.getItem('pathly_v2_session');
      if (saved) {
        try {
          appState.currentUser = JSON.parse(saved);
          const hash = window.location.hash.replace('#/', '');
          if (['dashboard.html', 'discover.html', 'community.html'].includes(hash)) {
            goPage(hash);
            return;
          }
          goPage('dashboard.html');
          return;
        } catch (e) {
          sessionStorage.removeItem('pathly_v2_session');
        }
      }
      goPage('index.html');
    });
  