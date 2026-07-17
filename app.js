// Weather Forecast Application - Core Logic

// Supabase Configuration
const SUPABASE_URL = "https://zimbmtukqltsxoymlhca.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InppbWJtdHVrcWx0c3hveW1saGNhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQyOTQzNzMsImV4cCI6MjA5OTg3MDM3M30.elV5TEzDZjCvjy5F2HxBEaX_Y-erIYaPoxah5tQNtRo";

// Create Supabase Client
const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State Management
const appState = {
  username: localStorage.getItem('weather_username') || '',
  latitude: null,
  longitude: null,
  lastFetchTime: 0,
  fetchInterval: 3 * 60 * 1000, // 3 minutes cache throttle
  weatherCode: 0,
  windSpeed: 0,
  watchId: null,
  map: null,
  userMarker: null,
  particleSystem: null,
  isIntroDone: false
};

// Weather Translations
const weatherDescriptions = {
  0: "Açıq səma",
  1: "Əsasən açıq",
  2: "Qismən buludlu",
  3: "Tam buludlu",
  45: "Duman",
  48: "Duman və qırov",
  51: "Yüngül çiskin",
  53: "Mutedil çiskin",
  55: "Güclü çiskin",
  56: "Yüngül dondurucu çiskin",
  57: "Güclü dondurucu çiskin",
  61: "Yüngül yağış",
  63: "Mutedil yağış",
  65: "Güclü yağış",
  66: "Yüngül dondurucu yağış",
  67: "Güclü dondurucu yağış",
  71: "Yüngül qar",
  73: "Mutedil qar",
  75: "Güclü qar",
  77: "Qar dənəcikləri",
  80: "Yüngül yağış leysanı",
  81: "Mutedil yağış leysanı",
  82: "Güclü yağış leysanı",
  85: "Yüngül qar leysanı",
  86: "Güclü qar leysanı",
  95: "Şimşəkli fırtına",
  96: "Dolu ilə şimşəkli fırtına",
  99: "Güclü dolu və fırtına"
};

// WMO Code to Theme Name
function mapWeatherCodeToTheme(code, windSpeed) {
  if ([95, 96, 99].includes(code)) return 'stormy';
  if (windSpeed > 24) return 'windy';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rainy';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snowy';
  return 'sunny';
}

// Particle Canvas Implementation
class ParticlesManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.animationFrameId = null;
    this.type = 'sunny';
    this.active = false;
    this.width = 0;
    this.height = 0;
    this.lightningTimer = null;
    
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.width = this.canvas.width = window.innerWidth;
    this.height = this.canvas.height = window.innerHeight;
  }

  setType(type) {
    if (this.type === type && this.particles.length > 0) return;
    this.type = type;
    this.particles = [];
    
    // Clear lightning interval if shifting away from stormy
    if (this.lightningTimer) {
      clearInterval(this.lightningTimer);
      this.lightningTimer = null;
    }

    const count = this.getParticleCount();
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle(true));
    }

    // Set up storm lightning
    if (type === 'stormy') {
      this.setupLightning();
    }
  }

  getParticleCount() {
    const isMobile = window.innerWidth < 768;
    if (this.type === 'sunny') return isMobile ? 15 : 35;
    if (this.type === 'rainy') return isMobile ? 50 : 100;
    if (this.type === 'snowy') return isMobile ? 40 : 85;
    if (this.type === 'windy') return isMobile ? 25 : 50;
    if (this.type === 'stormy') return isMobile ? 80 : 160;
    return 0;
  }

  createParticle(init = false) {
    const w = this.width;
    const h = this.height;
    
    if (this.type === 'sunny') {
      return {
        x: Math.random() * w,
        y: init ? Math.random() * h : h + 10,
        r: Math.random() * 2 + 0.5,
        speedY: -(Math.random() * 0.4 + 0.1),
        speedX: Math.random() * 0.3 - 0.15,
        alpha: Math.random() * 0.5 + 0.1,
        fadeSpeed: Math.random() * 0.003 + 0.001
      };
    }
    
    if (this.type === 'rainy' || this.type === 'stormy') {
      const isStorm = this.type === 'stormy';
      return {
        x: Math.random() * (w + 100) - 50,
        y: init ? Math.random() * h : -50,
        length: Math.random() * 20 + (isStorm ? 15 : 10),
        speedY: Math.random() * 12 + (isStorm ? 15 : 9),
        speedX: -(Math.random() * 2.5 + (isStorm ? 4 : 1.5)),
        weight: Math.random() * 1.2 + 0.6,
        alpha: Math.random() * 0.3 + 0.1
      };
    }
    
    if (this.type === 'snowy') {
      return {
        x: Math.random() * w,
        y: init ? Math.random() * h : -20,
        r: Math.random() * 2.5 + 0.8,
        step: Math.random() * 100,
        stepSpeed: Math.random() * 0.02 + 0.005,
        speedY: Math.random() * 0.8 + 0.4,
        speedX: Math.random() * 0.8 - 0.4
      };
    }
    
    if (this.type === 'windy') {
      const isLeaf = Math.random() < 0.25;
      return {
        isLeaf: isLeaf,
        x: init ? Math.random() * w : -80,
        y: Math.random() * h,
        r: Math.random() * 5 + 3,
        speedX: Math.random() * 3.5 + 2,
        speedY: Math.random() * 1.2 - 0.4,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: Math.random() * 0.04 - 0.02,
        color: Math.random() < 0.5 ? 'rgba(144, 169, 85, 0.65)' : 'rgba(210, 180, 140, 0.65)',
        length: Math.random() * 70 + 30,
        alpha: Math.random() * 0.1 + 0.03
      };
    }
  }

  setupLightning() {
    const triggerLightning = () => {
      const overlay = document.getElementById('lightning-overlay');
      if (!overlay) return;
      overlay.classList.add('flash-active');
      setTimeout(() => {
        overlay.classList.remove('flash-active');
      }, 400);
      
      // Setup next lightning
      const nextTime = Math.random() * 10000 + 7000; // 7-17 seconds
      this.lightningTimer = setTimeout(triggerLightning, nextTime);
    };
    
    this.lightningTimer = setTimeout(triggerLightning, 5000);
  }

  start() {
    this.active = true;
    this.loop();
  }

  stop() {
    this.active = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    if (this.lightningTimer) {
      clearTimeout(this.lightningTimer);
    }
  }

  loop() {
    if (!this.active) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.updateAndDraw();
    this.animationFrameId = requestAnimationFrame(() => this.loop());
  }

  updateAndDraw() {
    const w = this.width;
    const h = this.height;
    
    this.particles.forEach((p, idx) => {
      if (this.type === 'sunny') {
        p.y += p.speedY;
        p.x += p.speedX;
        if (p.y < -10 || p.x < -10 || p.x > w + 10) {
          this.particles[idx] = this.createParticle(false);
        } else {
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          this.ctx.fillStyle = `rgba(255, 230, 140, ${p.alpha})`;
          this.ctx.fill();
        }
      }
      
      else if (this.type === 'rainy' || this.type === 'stormy') {
        p.y += p.speedY;
        p.x += p.speedX;
        if (p.y > h || p.x < -50 || p.x > w + 50) {
          this.particles[idx] = this.createParticle(false);
          // Splatters on glass screen
          if (Math.random() < 0.08) {
            this.drawGlassSplash(Math.random() * w, Math.random() * h);
          }
        } else {
          this.ctx.beginPath();
          this.ctx.moveTo(p.x, p.y);
          this.ctx.lineTo(p.x + p.speedX * 0.7, p.y + p.length);
          this.ctx.strokeStyle = `rgba(185, 205, 230, ${p.alpha})`;
          this.ctx.lineWidth = p.weight;
          this.ctx.stroke();
        }
      }
      
      else if (this.type === 'snowy') {
        p.step += p.stepSpeed;
        p.y += p.speedY;
        p.x += Math.sin(p.step) * 0.7 + p.speedX;
        
        if (p.y > h + 10 || p.x < -10 || p.x > w + 10) {
          this.particles[idx] = this.createParticle(false);
        } else {
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          this.ctx.fill();
        }
      }
      
      else if (this.type === 'windy') {
        p.x += p.speedX;
        if (p.isLeaf) {
          p.y += p.speedY + Math.sin(p.x * 0.015) * 0.4;
          p.rotation += p.rotSpeed;
          if (p.x > w + 20 || p.y > h + 20 || p.y < -20) {
            this.particles[idx] = this.createParticle(false);
          } else {
            this.ctx.save();
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate(p.rotation);
            this.ctx.beginPath();
            this.ctx.moveTo(0, -p.r);
            this.ctx.quadraticCurveTo(p.r * 0.7, 0, 0, p.r);
            this.ctx.quadraticCurveTo(-p.r * 0.7, 0, 0, -p.r);
            this.ctx.fillStyle = p.color;
            this.ctx.fill();
            this.ctx.restore();
          }
        } else {
          p.y += p.speedY;
          if (p.x > w + 80) {
            this.particles[idx] = this.createParticle(false);
          } else {
            this.ctx.beginPath();
            this.ctx.moveTo(p.x, p.y);
            this.ctx.lineTo(p.x + p.length, p.y);
            this.ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha})`;
            this.ctx.lineWidth = 1.2;
            this.ctx.stroke();
          }
        }
      }
    });
  }

  drawGlassSplash(x, y) {
    let r = 1;
    const maxR = Math.random() * 5 + 3;
    const draw = () => {
      if (r > maxR || !this.active) return;
      this.ctx.beginPath();
      this.ctx.arc(x, y, r, 0, Math.PI * 2);
      this.ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * (1 - r / maxR)})`;
      this.ctx.lineWidth = 0.6;
      this.ctx.stroke();
      r += 0.6;
      requestAnimationFrame(draw);
    };
    draw();
  }
}

// Weather SVG Icon templates (Premium, Animated inline SVGs)
function getWeatherIconSVG(code) {
  // Clear Sky
  if (code === 0) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <circle class="svg-sun" cx="50" cy="50" r="22" />
        <g stroke="#ff9500" stroke-width="5" stroke-linecap="round">
          <line x1="50" y1="12" x2="50" y2="20" />
          <line x1="50" y1="80" x2="50" y2="88" />
          <line x1="12" y1="50" x2="20" y2="50" />
          <line x1="80" y1="50" x2="88" y2="50" />
          <line x1="23.14" y1="23.14" x2="28.79" y2="28.79" />
          <line x1="71.21" y1="71.21" x2="76.86" y2="76.86" />
          <line x1="23.14" y1="76.86" x2="28.79" y2="71.21" />
          <line x1="71.21" y1="28.79" x2="76.86" y2="23.14" />
        </g>
      </svg>
    `;
  }
  // Mainly clear / partly cloudy
  if (code === 1 || code === 2) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <circle class="svg-sun" cx="60" cy="38" r="16" />
        <path class="svg-cloud" d="M30 66 h30 a16 16 0 0 0 0 -32 a14 14 0 0 0 -26 -6 a18 18 0 0 0 -4 38 z" />
      </svg>
    `;
  }
  // Cloudy, Overcast, Fog
  if ([3, 45, 48].includes(code)) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <path class="svg-cloud-back" d="M42 54 h24 a12 12 0 0 0 0 -24 a10 10 0 0 0 -19 -4 a14 14 0 0 0 -5 28 z" />
        <path class="svg-cloud" d="M26 70 h36 a18 18 0 0 0 0 -36 a16 16 0 0 0 -30 -6 a20 20 0 0 0 -6 42 z" />
      </svg>
    `;
  }
  // Rainy, Drizzle, Showers
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <path class="svg-cloud" d="M26 60 h36 a18 18 0 0 0 0 -36 a16 16 0 0 0 -30 -6 a20 20 0 0 0 -6 42 z" />
        <g stroke="#007aff" stroke-width="4.5" stroke-linecap="round">
          <line class="svg-rain-drop" x1="32" y1="68" x2="28" y2="78" />
          <line class="svg-rain-drop" x1="46" y1="68" x2="42" y2="78" />
          <line class="svg-rain-drop" x1="60" y1="68" x2="56" y2="78" />
        </g>
      </svg>
    `;
  }
  // Snowy
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <path class="svg-cloud" d="M26 60 h36 a18 18 0 0 0 0 -36 a16 16 0 0 0 -30 -6 a20 20 0 0 0 -6 42 z" />
        <g stroke="#64d2ff" stroke-width="3" stroke-linecap="round">
          <circle class="svg-snowflake" cx="30" cy="72" r="3" />
          <circle class="svg-snowflake" cx="48" cy="74" r="3.5" />
          <circle class="svg-snowflake" cx="62" cy="71" r="2.5" />
        </g>
      </svg>
    `;
  }
  // Stormy, Thunderstorms
  if ([95, 96, 99].includes(code)) {
    return `
      <svg class="svg-weather-icon" viewBox="0 0 100 100">
        <path class="svg-cloud" d="M26 56 h36 a18 18 0 0 0 0 -36 a16 16 0 0 0 -30 -6 a20 20 0 0 0 -6 42 z" />
        <polyline points="46 56 36 72 48 72 38 88" fill="none" stroke="#ff9500" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round" />
      </svg>
    `;
  }
  // Default to Sunny/Cloudy hybrid
  return `
    <svg class="svg-weather-icon" viewBox="0 0 100 100">
      <circle class="svg-sun" cx="60" cy="38" r="16" />
      <path class="svg-cloud" d="M30 66 h30 a16 16 0 0 0 0 -32 a14 14 0 0 0 -26 -6 a18 18 0 0 0 -4 38 z" />
    </svg>
  `;
}

// Date Formatter in Azerbaijani
function formatAzerbaijaniDate(dateStr) {
  const date = new Date(dateStr);
  const days = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"];
  const months = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
  
  const dayName = days[date.getDay()];
  const dayNum = date.getDate();
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();
  
  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

function getDayNameAzerbaijani(dateStr) {
  const date = new Date(dateStr);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return "Bugün";
  }
  const days = ["Bazar", "B.ertəsi", "Ç.axşamı", "Çərşənbə", "C.axşamı", "Cümə", "Şənbə"];
  return days[date.getDay()];
}

// Update Sky UI state (Sun visibility, Background gradient, canvas state)
function updateAtmosphereTheme(themeName) {
  document.body.className = `weather-${themeName}`;
  const sunBg = document.getElementById('sun-bg-container');
  
  if (themeName === 'sunny' || themeName === 'windy') {
    sunBg.style.opacity = '1';
    sunBg.style.transform = 'scale(1) rotateX(20deg)';
  } else {
    sunBg.style.opacity = '0';
    sunBg.style.transform = 'scale(0) rotateX(0deg)';
  }

  if (appState.particleSystem) {
    appState.particleSystem.setType(themeName);
  }
}

// Setup User Interface Greeting
function renderGreeting() {
  const greetingText = document.getElementById('greeting-text');
  if (appState.username) {
    greetingText.textContent = `Salam, ${appState.username}! 👋`;
  } else {
    greetingText.textContent = 'Salam! 👋';
  }
  
  const dateText = document.getElementById('current-date');
  const now = new Date();
  // Simple format
  const months = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
  dateText.textContent = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

// User Profile Actions
function setupProfileHandlers() {
  const modal = document.getElementById('name-modal');
  const input = document.getElementById('username-input');
  const saveBtn = document.getElementById('save-name-btn');
  const editBtn = document.getElementById('edit-profile-btn');
  const title = document.getElementById('modal-title');
  const desc = document.getElementById('modal-desc');

  const openProfileModal = (isFirstVisit = false) => {
    if (isFirstVisit) {
      title.textContent = 'Xoş gəlmisiniz!';
      desc.textContent = 'Sizə daha fərdiləşdirilmiş hava məlumatı təqdim etmək üçün adınızı daxil edin.';
      input.value = '';
    } else {
      title.textContent = 'Profili Yenilə';
      desc.textContent = 'Adınızı dəyişmək üçün yeni adı daxil edin.';
      input.value = appState.username;
    }
    modal.classList.add('active');
    input.focus();
  };

  const closeProfileModal = () => {
    modal.classList.remove('active');
  };

  saveBtn.addEventListener('click', () => {
    const val = input.value.trim();
    if (!val) {
      input.style.borderColor = '#ff3b30';
      input.animate([
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(5px)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(0)' }
      ], { duration: 200 });
      return;
    }
    
    appState.username = val;
    localStorage.setItem('weather_username', val);
    renderGreeting();
    closeProfileModal();

    // Check location flow after modal is handled on first launch
    if (!appState.latitude && !appState.longitude) {
      document.getElementById('location-consent-card').style.display = 'flex';
    }
  });

  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') saveBtn.click();
  });

  input.addEventListener('input', () => {
    input.style.borderColor = 'rgba(0,0,0,0.15)';
  });

  editBtn.addEventListener('click', () => openProfileModal(false));

  return { openProfileModal };
}

// Leaflet Map Handlers
function updateMapCoordinates(lat, lon) {
  if (!appState.map) {
    appState.map = L.map('map', { zoomControl: false }).setView([lat, lon], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap'
    }).addTo(appState.map);

    L.control.zoom({
      position: 'bottomright'
    }).addTo(appState.map);

    const userIcon = L.divIcon({
      className: 'user-location-marker-container',
      html: '<div class="user-location-marker"><div class="user-location-dot"></div><div class="user-location-pulse"></div></div>',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    appState.userMarker = L.marker([lat, lon], { icon: userIcon }).addTo(appState.map);
    appState.userMarker.bindTooltip("Siz buradasınız", {
      permanent: true,
      direction: 'top',
      className: 'custom-leaflet-tooltip',
      offset: [0, -10]
    }).openTooltip();
  } else {
    const latlng = L.latLng(lat, lon);
    appState.userMarker.setLatLng(latlng);
    appState.map.panTo(latlng);
  }
}

// Geolocation Consent Handlers
function setupLocationHandlers(onConsentGranted) {
  const consentCard = document.getElementById('location-consent-card');
  const errorCard = document.getElementById('location-error-card');
  const errorMsg = document.getElementById('location-error-message');
  const instruction = document.getElementById('settings-instruction');
  const requestBtn = document.getElementById('request-location-btn');
  const retryBtn = document.getElementById('retry-location-btn');

  const initiateLocationCheck = () => {
    consentCard.style.display = 'none';
    errorCard.style.display = 'none';
    
    const geoOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        appState.latitude = pos.coords.latitude;
        appState.longitude = pos.coords.longitude;
        onConsentGranted(pos.coords.latitude, pos.coords.longitude);
        startRealTimeTracking();
      },
      (err) => {
        consentCard.style.display = 'none';
        errorCard.style.display = 'flex';
        instruction.style.display = 'none';
        
        if (err.code === err.PERMISSION_DENIED) {
          errorMsg.textContent = "Hava məlumatını göstərmək üçün yerləşmə icazəsi lazımdır.";
          instruction.style.display = 'block';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          errorMsg.textContent = "Yerləşdiyiniz koordinatlar müəyyən edilə bilmədi.";
        } else if (err.code === err.TIMEOUT) {
          errorMsg.textContent = "Yerləşmə sorğusu vaxt limitini keçdi.";
        } else {
          errorMsg.textContent = "Gözlənilməyən yerləşmə xətası baş verdi.";
        }
      },
      geoOptions
    );
  };

  requestBtn.addEventListener('click', initiateLocationCheck);
  retryBtn.addEventListener('click', initiateLocationCheck);
}

// Watch user position in real-time
function startRealTimeTracking() {
  if (appState.watchId) navigator.geolocation.clearWatch(appState.watchId);
  
  const watchOptions = {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  };

  appState.watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      
      // Update marker positions smoothly
      if (appState.map) {
        updateMapCoordinates(lat, lon);
      }

      // Check if distance change is significant or cache is stale
      const distDiff = appState.latitude ? Math.sqrt(Math.pow(lat - appState.latitude, 2) + Math.pow(lon - appState.longitude, 2)) : 0;
      const timeDiff = Date.now() - appState.lastFetchTime;

      if (distDiff > 0.0015 || timeDiff > appState.fetchInterval) {
        appState.latitude = lat;
        appState.longitude = lon;
        fetchWeatherData(lat, lon);
      }
    },
    (err) => {
      console.warn("Real-time tracking warning: ", err);
    },
    watchOptions
  );
}

// Sync user data to Supabase (INSERT or UPDATE by name)
async function syncUserToSupabase({ name, city, district, country, latitude, longitude, weather, temperature, humidity, wind_speed }) {
  try {
    const payload = {
      name,
      city,
      district,
      country,
      latitude,
      longitude,
      weather,
      temperature,
      humidity,
      wind_speed,
      last_seen: new Date().toISOString()
    };
    console.log('Supabase sync payload:', payload);

    const { data, error } = await supabaseClient
      .from('users')
      .upsert(payload, { onConflict: 'name' })
      .select();

    if (error) {
      console.error('Supabase sync error:', error);
    } else {
      console.log('User synced to Supabase', data);
    }
  } catch (err) {
    console.error('Supabase sync exception:', err);
  }
}

// API Integration: Fetch all weather metrics and geocodings in parallel
async function fetchWeatherData(lat, lon) {
  appState.lastFetchTime = Date.now();
  
  const dashboard = document.getElementById('weather-dashboard');
  const consentCard = document.getElementById('location-consent-card');
  const errorCard = document.getElementById('location-error-card');

  try {
    // 1. Fetch Reverse Geocoding for current city name
    const geocodeUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
    const geocodePromise = fetch(geocodeUrl, {
      headers: { 'Accept-Language': 'az' }
    }).then(res => res.json()).catch(err => {
      console.warn("Reverse Geocoding error:", err);
      return { address: { city: 'Məlum Mövqe', county: 'Azərbaycan' } };
    });

    // 2. Fetch Nearby Settlements from Nominatim viewbox search
    const nearbyPromise = getNearbySettlements(lat, lon);

    // Run geocoding lookup first to prepare settlement names
    const [geoResult, nearbySettlements] = await Promise.all([geocodePromise, nearbyPromise]);

    const addr = geoResult.address || {};
    const cityText = addr.city || addr.town || addr.village || addr.suburb || addr.hamlet || addr.municipality || "Yerli Ərazi";
    const regionText = addr.county || addr.state_district || addr.state || addr.country || "Azərbaycan";

    document.getElementById('weather-city').textContent = cityText;
    document.getElementById('weather-region').textContent = regionText;

    // 3. Batch Weather Queries via single Open-Meteo query
    // Build multiple coordinate arrays for open-meteo query parameters
    let latitudes = [lat];
    let longitudes = [lon];

    nearbySettlements.forEach(item => {
      latitudes.push(item.lat);
      longitudes.push(item.lon);
    });

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitudes.join(',')}&longitude=${longitudes.join(',')}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index,visibility&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;

    const weatherRes = await fetch(weatherUrl);
    if (!weatherRes.ok) throw new Error("Open-Meteo weather fetch failed");
    
    // Batch responses
    let weatherData = await weatherRes.json();
    if (!Array.isArray(weatherData)) {
      weatherData = [weatherData]; // handle single element return if only user lat/lon was queries
    }

    const mainForecast = weatherData[0];

    // Render weather metrics to UI
    renderMainWeather(mainForecast);
    renderHourlyForecast(mainForecast.hourly);
    renderDailyForecast(mainForecast.daily);
    renderNearbyRegions(weatherData.slice(1), nearbySettlements);

    // Update map to center
    updateMapCoordinates(lat, lon);

    // Layout configurations
    consentCard.style.display = 'none';
    errorCard.style.display = 'none';
    dashboard.style.display = 'flex';

    // Stagger in animation triggers
    const staggers = document.querySelectorAll('.stagger-in');
    staggers.forEach((el, index) => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      el.style.animation = `cardFadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.1}s forwards`;
    });

    // Sync user data to Supabase
    const current = mainForecast.current;
    syncUserToSupabase({
      name: appState.username,
      city: cityText,
      district: regionText,
      country: addr.country || 'Azərbaycan',
      latitude: lat,
      longitude: lon,
      weather: weatherDescriptions[current.weather_code] || 'Hava proqnozu',
      temperature: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m,
      wind_speed: current.wind_speed_10m
    });

  } catch (err) {
    console.error("API error:", err);
    errorCard.style.display = 'flex';
    document.getElementById('location-error-message').textContent = "Hava məlumatını yükləmək mümkün olmadı. İnternet əlaqənizi yoxlayın.";
  }
}

// Bounding box search to detect actual nearby towns/regions
async function getNearbySettlements(lat, lon) {
  let regions = [];
  try {
    const boxSize = 0.3; // 25-30km viewbox
    const viewboxUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=city,town,village,hamlet&limit=8&viewbox=${lon-boxSize},${lat+boxSize},${lon+boxSize},${lat-boxSize}&bounded=1`;
    const res = await fetch(viewboxUrl, {
      headers: { 'Accept-Language': 'az' }
    });
    if (res.ok) {
      const data = await res.json();
      data.forEach(item => {
        const name = item.name;
        const itemLat = parseFloat(item.lat);
        const itemLon = parseFloat(item.lon);
        // Distance difference
        const d = Math.sqrt(Math.pow(itemLat - lat, 2) + Math.pow(itemLon - lon, 2));
        
        if (d > 0.06 && !regions.some(r => r.name === name)) {
          regions.push({ name, lat: itemLat, lon: itemLon });
        }
      });
    }
  } catch (e) {
    console.warn("Nearby search warning: ", e);
  }

  // Backup synthetic coordinates if no settlements returned by Nominatim
  const fallbacks = [
    { name: "Şimal Bölgəsi", latOffset: 0.15, lonOffset: 0 },
    { name: "Cənub Bölgəsi", latOffset: -0.15, lonOffset: 0 },
    { name: "Şərq Bölgəsi", latOffset: 0, lonOffset: 0.18 },
    { name: "Qərb Bölgəsi", latOffset: 0, lonOffset: -0.18 }
  ];

  let i = 0;
  while (regions.length < 4 && i < fallbacks.length) {
    const fb = fallbacks[i++];
    const fbLat = lat + fb.latOffset;
    const fbLon = lon + fb.lonOffset;
    if (!regions.some(r => Math.abs(r.lat - fbLat) < 0.04 && Math.abs(r.lon - fbLon) < 0.04)) {
      regions.push({ name: fb.name, lat: fbLat, lon: fbLon });
    }
  }

  return regions.slice(0, 4);
}

// Display core parameters
function renderMainWeather(data) {
  const current = data.current;
  const temp = Math.round(current.temperature_2m);
  const feel = Math.round(current.apparent_temperature);
  const code = current.weather_code;
  const wind = current.wind_speed_10m;
  
  appState.weatherCode = code;
  appState.windSpeed = wind;

  // Temperature and feel
  document.getElementById('weather-temp').innerHTML = `${temp}<span class="temp-unit">°C</span>`;
  document.getElementById('weather-feel').textContent = `Hiss olunan: ${feel}°C`;
  
  // Icon and Description
  const iconBox = document.getElementById('main-weather-icon-box');
  iconBox.innerHTML = getWeatherIconSVG(code);
  
  const desc = weatherDescriptions[code] || "Hava proqnozu";
  document.getElementById('weather-desc').textContent = desc;

  // Extra Details
  document.getElementById('weather-humidity').textContent = `${current.relative_humidity_2m}%`;
  document.getElementById('weather-wind').textContent = `${wind} km/s`;
  document.getElementById('weather-pressure').textContent = `${Math.round(current.pressure_msl)} hPa`;
  document.getElementById('weather-visibility').textContent = `${(current.visibility / 1000).toFixed(1)} km`;
  document.getElementById('weather-uv').textContent = current.uv_index.toFixed(1);

  // Sunrise / Sunset times
  const sunriseISO = data.daily.sunrise[0];
  const sunsetISO = data.daily.sunset[0];
  document.getElementById('weather-sunrise').textContent = formatISOTime(sunriseISO);
  document.getElementById('weather-sunset').textContent = formatISOTime(sunsetISO);

  // Current Local Time
  const now = new Date();
  const pad = (n) => n < 10 ? '0' + n : n;
  document.getElementById('weather-time').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

  // Update Dynamic Theme background
  const theme = mapWeatherCodeToTheme(code, wind);
  updateAtmosphereTheme(theme);
}

function formatISOTime(isoStr) {
  if (!isoStr) return "--:--";
  const parts = isoStr.split('T');
  if (parts.length < 2) return "--:--";
  const timeParts = parts[1].split(':');
  return `${timeParts[0]}:${timeParts[1]}`;
}

// 24 Hour Scroll Renderer
function renderHourlyForecast(hourly) {
  const container = document.getElementById('hourly-forecast-container');
  container.innerHTML = '';
  
  const now = new Date();
  const currentHour = now.getHours();
  
  // Get 24 hours starting from current hour
  for (let i = currentHour; i < currentHour + 24; i++) {
    const idx = i;
    const timeStr = hourly.time[idx];
    if (!timeStr) continue;

    const time = new Date(timeStr);
    const hourLabel = `${time.getHours()}:00`;
    const temp = Math.round(hourly.temperature_2m[idx]);
    const code = hourly.weather_code[idx];
    const precip = hourly.precipitation_probability[idx];

    const card = document.createElement('div');
    card.className = 'glass-card hourly-card';
    card.innerHTML = `
      <span class="hourly-time">${hourLabel}</span>
      <div class="hourly-icon">${getWeatherIconSVG(code)}</div>
      <span class="hourly-temp">${temp}°C</span>
      <span class="hourly-precip">${precip > 0 ? precip + '%' : '&nbsp;'}</span>
    `;
    container.appendChild(card);
  }
}

// 7 Day Forecast list renderer
function renderDailyForecast(daily) {
  const container = document.getElementById('daily-forecast-container');
  container.innerHTML = '';

  for (let i = 0; i < 7; i++) {
    const timeStr = daily.time[i];
    if (!timeStr) continue;

    const dayName = getDayNameAzerbaijani(timeStr);
    const tempMax = Math.round(daily.temperature_2m_max[i]);
    const tempMin = Math.round(daily.temperature_2m_min[i]);
    const code = daily.weather_code[i];
    const precipMax = daily.precipitation_probability_max[i];
    const windMax = Math.round(daily.wind_speed_10m_max[i]);

    const row = document.createElement('div');
    row.className = 'daily-row';
    row.innerHTML = `
      <span class="daily-day">${dayName}</span>
      <div class="daily-icon-box">
        <div class="daily-icon">${getWeatherIconSVG(code)}</div>
        <span class="daily-precip-prob">${precipMax > 15 ? precipMax + '%' : ''}</span>
      </div>
      <div class="daily-wind-info">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 3a2.5 2.5 0 1 0-2.3 3.4H2M19 12a3.5 3.5 0 1 0-3.2 4.9H2M15.5 7.5a2.5 2.5 0 1 0-2.2 3.5H2"/></svg>
        <span>${windMax} km/s</span>
      </div>
      <div class="daily-temps">
        <span class="daily-temp-max">${tempMax}°C</span>
        <span class="daily-temp-min">${tempMin}°C</span>
      </div>
    `;
    container.appendChild(row);
  }
}

// Nearby Regions horizontal scroll list
function renderNearbyRegions(nearbyForecasts, settlements) {
  const container = document.getElementById('nearby-regions-container');
  container.innerHTML = '';

  nearbyForecasts.forEach((forecast, idx) => {
    const sett = settlements[idx];
    if (!sett) return;

    const temp = Math.round(forecast.current.temperature_2m);
    const code = forecast.current.weather_code;
    const desc = weatherDescriptions[code] || "Hava";

    const card = document.createElement('div');
    card.className = 'glass-card nearby-card';
    card.innerHTML = `
      <span class="nearby-name" title="${sett.name}">${sett.name}</span>
      <div class="nearby-weather-info">
        <span class="nearby-temp">${temp}°C</span>
        <div class="nearby-icon">${getWeatherIconSVG(code)}</div>
      </div>
      <span class="nearby-desc" title="${desc}">${desc}</span>
    `;
    container.appendChild(card);
  });
}

// Introduction animation flow
function runIntroAnimation(onAnimationComplete) {
  const intro = document.getElementById('intro-overlay');
  const sun = document.getElementById('intro-sun');
  const logo = document.getElementById('intro-logo');

  // Sequential triggers
  // 1. Sun scales in
  setTimeout(() => {
    sun.style.transform = 'scale(1)';
  }, 100);

  // 2. Logo fades in
  setTimeout(() => {
    logo.style.opacity = '1';
    logo.style.transform = 'translateY(0)';
  }, 700);

  // 3. Clouds split and overlay fades out (approx 2.5 seconds total)
  setTimeout(() => {
    intro.classList.add('intro-loaded');
    intro.style.opacity = '0';
    setTimeout(() => {
      intro.style.visibility = 'hidden';
      onAnimationComplete();
    }, 800); // fade transition wait
  }, 2500);
}

// Initialise App Flow
document.addEventListener('DOMContentLoaded', () => {
  // Reset scroll
  window.scrollTo(0, 0);

  // Start Canvas Particle loop background immediately (sunny by default)
  const canvas = document.getElementById('particles-canvas');
  appState.particleSystem = new ParticlesManager(canvas);
  appState.particleSystem.setType('sunny');
  appState.particleSystem.start();

  // Setup Profile Actions
  const profileActions = setupProfileHandlers();

  // Run intro transitions
  runIntroAnimation(() => {
    appState.isIntroDone = true;
    
    // Load styling for cards to fade in
    document.getElementById('app-container').classList.add('ready');

    // Flow branching: User name stored?
    if (!appState.username) {
      // First visit: Show name entry dialog
      profileActions.openProfileModal(true);
    } else {
      // Return visit: Greeting text updates, check location consent card
      renderGreeting();
      document.getElementById('location-consent-card').style.display = 'flex';
    }
  });

  // Setup Location Request Event Handlers
  setupLocationHandlers((lat, lon) => {
    // When location consent is granted:
    fetchWeatherData(lat, lon);
  });
});
