// ═══════════════════════════════════════════════════════════
//  CONFIGURACIÓN FIREBASE
//  Para activar la sincronización multidispositivo:
//  1. Crea un proyecto en https://console.firebase.google.com
//  2. Agrega una Realtime Database
//  3. Reemplaza los valores de FIREBASE_CONFIG con los tuyos
//  4. Cambia FIREBASE_ACTIVO a true
// ═══════════════════════════════════════════════════════════
const FIREBASE_ACTIVO = true;
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCwP2ie_YHDQQxmRAn4EJA1Mnii4K6-mEY",
  authDomain: "adviento-b28a2.firebaseapp.com",
  databaseURL: "https://adviento-b28a2-default-rtdb.firebaseio.com",
  projectId: "adviento-b28a2",
  storageBucket: "adviento-b28a2.firebasestorage.app",
  messagingSenderId: "246566139517",
  appId: "1:246566139517:web:d0b50909686628dec22314"
};

// ═══════════════════════════════════════════════════════════
//  ESTADO DE LA APP
// ═══════════════════════════════════════════════════════════
let domingoActual = 1;
let esDirector = new URLSearchParams(location.search).has('director');
let lineaActualId = null;
let todasLasLineas = [];
let firebaseDB = null;
let syncRef = null;

// ═══════════════════════════════════════════════════════════
//  SVG DE VELAS
// ═══════════════════════════════════════════════════════════
const COLORES_VELA = {
  verde: { cuerpo: '#2d6a2d', base: '#1e4a1e' },
  rosa:  { cuerpo: '#c084fc', base: '#86198f' },
};

function velasSVG(colores) {
  return colores.map(c => {
    const { cuerpo, base } = COLORES_VELA[c] || COLORES_VELA.verde;
    return `<svg viewBox="0 0 14 36" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="7" cy="4.5" rx="3" ry="4.5" fill="#f59e0b" opacity="0.95"/>
      <rect x="3" y="8" width="8" height="22" rx="2" fill="${cuerpo}"/>
      <rect x="4" y="28" width="6" height="4" rx="1" fill="${base}"/>
    </svg>`;
  }).join('');
}

function renderizarVelas() {
  document.querySelectorAll('[data-velas]').forEach(el => {
    const colores = el.dataset.velas.split(',');
    el.innerHTML = velasSVG(colores);
  });
}

// ═══════════════════════════════════════════════════════════
//  INICIALIZACIÓN
// ═══════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  renderizarVelas();

  // Detectar domingo actual por fecha
  const ahora = new Date();
  const domingoDetectado = detectarDomingo(ahora);
  if (domingoDetectado) irDomingo(domingoDetectado, false);

  // Panel director
  if (esDirector) {
    document.getElementById('panel-director').classList.add('visible');
    document.getElementById('btn-director').classList.add('activo');
    document.body.classList.add('director-visible');
  }

  // Firebase
  if (FIREBASE_ACTIVO) {
    iniciarFirebase();
  } else {
    document.getElementById('estado-sync').textContent = '📴 Modo local';
  }

  // Indexar líneas del domingo actual
  indexarLineas();
});

function detectarDomingo(fecha) {
  // Domingos de Adviento 2026
  const domingos = [
    new Date('2026-11-29'), // 1er
    new Date('2026-12-06'), // 2do
    new Date('2026-12-13'), // 3er
    new Date('2026-12-20'), // 4to
  ];
  for (let i = domingos.length - 1; i >= 0; i--) {
    if (fecha >= domingos[i]) return i + 1;
  }
  return 1;
}

// ═══════════════════════════════════════════════════════════
//  NAVEGACIÓN DE DOMINGOS
// ═══════════════════════════════════════════════════════════
function irDomingo(n, animate = true) {
  document.querySelectorAll('.domingo-seccion').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.tab-domingo').forEach(t => t.classList.remove('activo'));

  document.getElementById('domingo-' + n).style.display = 'block';
  document.querySelector('[data-domingo="' + n + '"]').classList.add('activo');
  domingoActual = n;
  lineaActualId = null;

  if (animate) window.scrollTo({ top: 0, behavior: 'smooth' });
  indexarLineas();
}

// ═══════════════════════════════════════════════════════════
//  LECTURA GUIADA
// ═══════════════════════════════════════════════════════════
function indexarLineas() {
  const seccion = document.getElementById('domingo-' + domingoActual);
  todasLasLineas = Array.from(seccion.querySelectorAll('[data-id]'));
}

function resaltarLinea(id) {
  document.querySelectorAll('.resaltada').forEach(el => el.classList.remove('resaltada'));

  if (!id) { lineaActualId = null; return; }

  const el = document.querySelector('[data-id="' + id + '"]');
  if (!el) return;

  el.classList.add('resaltada');
  lineaActualId = id;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function lineaSiguiente() {
  indexarLineas();
  if (todasLasLineas.length === 0) return;

  if (!lineaActualId) {
    const primero = todasLasLineas[0];
    if (primero) aplicarCambioLinea(primero.dataset.id);
    return;
  }

  const idx = todasLasLineas.findIndex(el => el.dataset.id === lineaActualId);
  if (idx < todasLasLineas.length - 1) {
    aplicarCambioLinea(todasLasLineas[idx + 1].dataset.id);
  }
}

function lineaAnterior() {
  indexarLineas();
  if (!lineaActualId) return;

  const idx = todasLasLineas.findIndex(el => el.dataset.id === lineaActualId);
  if (idx > 0) {
    aplicarCambioLinea(todasLasLineas[idx - 1].dataset.id);
  } else {
    aplicarCambioLinea(null);
  }
}

function reiniciarLinea() {
  aplicarCambioLinea(null);
}

function aplicarCambioLinea(id) {
  resaltarLinea(id);
  if (FIREBASE_ACTIVO && esDirector && syncRef) {
    syncRef.set({
      domingo: domingoActual,
      linea: id || '',
      ts: Date.now()
    });
  }
}

// ═══════════════════════════════════════════════════════════
//  FIREBASE (opcional)
// ═══════════════════════════════════════════════════════════
function iniciarFirebase() {
  try {
    const script1 = document.createElement('script');
    script1.src = 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js';
    script1.onload = () => {
      const script2 = document.createElement('script');
      script2.src = 'https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js';
      script2.onload = () => {
        try {
          firebase.initializeApp(FIREBASE_CONFIG);
          firebaseDB = firebase.database();
          syncRef = firebaseDB.ref('adviento/estado');

          document.getElementById('estado-sync').textContent = '🔥 Firebase conectado';

          if (!esDirector) {
            syncRef.on('value', snap => {
              const data = snap.val();
              if (!data) return;
              if (data.domingo !== domingoActual) irDomingo(data.domingo);
              resaltarLinea(data.linea || null);
            });
          } else {
            document.getElementById('estado-sync').textContent = '🔥 Director activo';
          }
        } catch(e) {
          document.getElementById('estado-sync').textContent = '❌ Error Firebase';
        }
      };
      document.head.appendChild(script2);
    };
    document.head.appendChild(script1);
  } catch(e) {
    document.getElementById('estado-sync').textContent = '❌ Error al cargar Firebase';
  }
}

// ═══════════════════════════════════════════════════════════
//  TEMA CLARO / OSCURO
// ═══════════════════════════════════════════════════════════
// ── Tamaño de fuente ajustable ─────────────────
let nivelFuente = 0;
function aplicarFuente() {
  const base = 20 + nivelFuente * 2;
  const r = document.documentElement;
  r.style.setProperty('--fuente-base', base + 'px');
  r.style.setProperty('--fuente-texto', base + 'px');
  r.style.setProperty('--fuente-rol', (base - 1) + 'px');
  try { localStorage.setItem('nivelFuente', nivelFuente); } catch(e) {}
}
function cambiarFuente(dir) {
  nivelFuente = Math.max(-2, Math.min(4, nivelFuente + dir));
  aplicarFuente();
}
(function() {
  try {
    const saved = localStorage.getItem('nivelFuente');
    if (saved !== null) { nivelFuente = parseInt(saved); aplicarFuente(); }
  } catch(e) {}
})();

function toggleTema() {
  const body = document.body;
  const btn = document.getElementById('btn-tema');
  if (body.dataset.theme === 'dark') {
    body.dataset.theme = 'light';
    btn.textContent = '🌙 Oscuro';
  } else {
    body.dataset.theme = 'dark';
    btn.textContent = '☀️ Claro';
  }
}

// ═══════════════════════════════════════════════════════════
//  MODO DIRECTOR (toggle desde botón)
// ═══════════════════════════════════════════════════════════
function toggleDirector() {
  esDirector = !esDirector;
  const panel = document.getElementById('panel-director');
  const btn = document.getElementById('btn-director');
  if (esDirector) {
    panel.classList.add('visible');
    btn.classList.add('activo');
    document.body.classList.add('director-visible');
    indexarLineas();
  } else {
    panel.classList.remove('visible');
    btn.classList.remove('activo');
    document.body.classList.remove('director-visible');
  }
}

// ═══════════════════════════════════════════════════════════
//  TECLADO (TV / presentación)
// ═══════════════════════════════════════════════════════════
document.addEventListener('keydown', e => {
  if (!esDirector) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
    e.preventDefault(); lineaSiguiente();
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault(); lineaAnterior();
  }
  if (e.key === 'r' || e.key === 'R') reiniciarLinea();
  if (e.key >= '1' && e.key <= '4') irDomingo(parseInt(e.key));
});
