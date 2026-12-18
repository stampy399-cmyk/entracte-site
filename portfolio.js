(() => {
  'use strict';
  const items = window.estateCases;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const text = (selector, value) => { $(selector).textContent = value };
  const number = i => String(i).padStart(2, '0');
  const path = file => 'assets/cases/' + file;
  const cover = item => item.clips[0][0];
  const duration = item => item.clips.length === 1 ? item.clips[0][1] : item.clips.length + ' видео';
  const hero = $('.showcase');
  const visual = $('.pf-view');
  const modal = $('.pf-case');
  const mainVideo = $('video', modal);
  const formats = ['Все', ...new Set(items.map(item => item.group))];
  let featured = 0;
  let selection = items;
  let playlist = items;
  let current, focusReturn;

  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 14a9 9 0 0 1-10.9-11 9.1 9.1 0 1 0 10.9 11Z"/></svg>';
  const lighting = document.createElement('div');
  lighting.className = 'pf-lighting';
  lighting.setAttribute('role','group');
  lighting.setAttribute('aria-label','Освещение на обложке');
  lighting.innerHTML = '<button>'+sun+'День</button><button>'+moon+'Вечер</button>';
  const panel = document.createElement('div');
  panel.className = 'pf-panel';
  const frame = document.createElement('button');
  frame.className = 'pf-frame';
  frame.setAttribute('aria-label', 'Открыть видео кейса');
  frame.onclick = () => $('.pf-open').click();
  frame.append(visual);
  const tray = document.createElement('div');
  tray.className = 'pf-tray';
  tray.append(lighting, $('.pf-switch', hero));
  panel.append(frame, tray);
  $('.pf-in', hero).append(panel);
  function light(day) {
    const item = items[featured];
    const img = $('img', visual);
    img.onload = () => {
      const retina = Math.max(1, Math.min(2,devicePixelRatio));
      panel.style.setProperty('--cap', Math.floor(img.naturalWidth / retina) + 'px');
    };
    img.src = path((day ? item.day : cover(item)) + '.jpg');
    if (img.complete) img.onload();
    [...lighting.children].forEach((b,i) => b.setAttribute('aria-pressed', String(day === (i===0))));
  }
  lighting.children[0].onclick = () => light(true);
  lighting.children[1].onclick = () => light(false);
  function showFeature(i) {
    featured = (i + items.length) % items.length;
    const item = items[featured];
    panel.dataset.art = cover(item);
    visual.dataset.art = cover(item);
    lighting.hidden = !item.day;
    light(false);
    text('#position', number(featured + 1) + ' / ' + number(items.length));
    text('#featureTitle', item.title);
    text('#featureTask', item.task);
    text('#featureDuration', duration(item));
  }
  $('.prev', hero).onclick = () => showFeature(featured - 1);
  $('.next', hero).onclick = () => showFeature(featured + 1);
  $('.pf-open').onclick = () => showCase(items[featured], items);
  showFeature(0);

  const filters = $('.pf-filters');
  formats.forEach(name => {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => list(name);
    filters.append(button);
  });
  function list(format) {
    selection = items.filter(item => format === 'Все' || item.group === format);
    [...filters.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === format)));
    text('#total',number(selection.length));
    const gallery = $('.pf-grid');
    gallery.replaceChildren();
    selection.forEach((item, i) => {
      const card = document.createElement('button');
      card.className = 'pf-card';
      card.dataset.art = cover(item);
      card.setAttribute('aria-haspopup', 'dialog');
      card.innerHTML = '<span class="pf-cover"><img alt=""><span class="pf-icon"><svg aria-hidden="true"><use href="#pf-play"/></svg></span><span class="pf-length"></span></span><span class="pf-caption"></span>';
      const img = $('img',card);
      if (i >= 4) img.loading = 'lazy';
      img.src = path(cover(item) + '.jpg');
      $('.pf-length',card).textContent = duration(item);
      $('.pf-caption',card).textContent = item.title;
      card.onclick = () => showCase(item, selection);
      gallery.append(card);
    });
  }
  list('Все');

  const episodes = $('.pf-episodes');
  // Используем родное соотношение сторон. На Retina ограничиваем размер по числу пикселей в файле.
  function fit(width, height) {
    if (!width || !height) return;
    const aspect = width / height;
    const pixelRatio = Math.max(1, Math.min(devicePixelRatio || 1, 2));
    const native = Math.floor(width / pixelRatio);
    modal.style.setProperty('--src-width', native + 'px');
    modal.style.setProperty('--src-height', Math.floor(height / pixelRatio) + 'px');
    modal.style.setProperty('--src-aspect', aspect);
    modal.classList.toggle('vertical', aspect < 1);
    modal.classList.toggle('wide', aspect >= 1.5);
  }
  for (const event of ['loadedmetadata', 'resize']) {
    mainVideo.addEventListener(event, () => fit(mainVideo.videoWidth, mainVideo.videoHeight));
  }
  addEventListener('resize', () => { if (modal.open) fit(mainVideo.videoWidth, mainVideo.videoHeight) });
  // Полный 5K идёт фрагментами. Совместимая копия AVC играет и без поддержки HEVC.
  let hls = null;
  let playback = 0;
  const choice = document.createElement('div');
  choice.className = 'pf-resolution';
  choice.setAttribute('role', 'group');
  choice.setAttribute('aria-label', 'Качество видео');
  choice.innerHTML = '<button type="button">Full HD</button><button type="button">5K</button>';
  $('.pf-navigation').prepend(choice);
  let preferred = '';
  function disconnect() {
    ++playback;
    mainVideo.onerror = null;
    if (hls) { hls.destroy(); hls = null; }
  }
  function attachMovie(file) {
    const master = file === 'gelendzhik' || file === 'krasnodar';
    const hevc = 'video/mp4; codecs="hvc1.1.6.L180.B0"';
    const native = !!mainVideo.canPlayType('application/vnd.apple.mpegurl') && !!mainVideo.canPlayType(hevc);
    const mse = window.Hls && Hls.isSupported() && window.MediaSource && MediaSource.isTypeSupported(hevc);
    let available = master && (native || mse);
    function setResolution(high, time, keepPlaying) {
      disconnect();
      mainVideo.preload = 'metadata';
      const id = playback;
      choice.hidden = !available;
      [...choice.children].forEach((b,i) => b.setAttribute('aria-pressed',String(high === !!i)));
      const fallback = () => {
        if (id !== playback || !high || !modal.open) return;
        available = false;
        setResolution(false, mainVideo.currentTime || time, true);
      };
      const resume = () => {
        if (id !== playback) return;
        if (time > 0) mainVideo.currentTime = time;
        if (keepPlaying) mainVideo.play().catch(() => {});
      };
      if (high) mainVideo.onerror = fallback;
      if (high && !native) {
        hls = new Hls({maxBufferLength: 9, maxMaxBufferLength: 15, backBufferLength: 5, startPosition: time});
        hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) fallback() });
        hls.on(Hls.Events.MANIFEST_PARSED, resume);
        hls.loadSource(path(file+'/movie.m3u8'));
        hls.attachMedia(mainVideo);
        if (keepPlaying) mainVideo.play().catch(() => {});
      } else {
        mainVideo.src = path(file + (high ? '/movie.m3u8' : '.mp4'));
        if (time > 0) mainVideo.addEventListener('loadedmetadata', () => {
          if (id === playback) mainVideo.currentTime = time;
        }, {once:true});
        if (keepPlaying) mainVideo.play().catch(() => {});
      }
    }
    [...choice.children].forEach((button,i) => {
      button.onclick = () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        preferred = i ? '5k' : 'hd';
        setResolution(!!i, mainVideo.currentTime, !mainVideo.paused);
      };
    });
    const use5k = preferred ? preferred === '5k' : innerWidth >= 1024 && !navigator.connection?.saveData;
    setResolution(!!available && use5k, 0, true);
  }
  function openClip(i) {
    const [file] = current.clips[i];
    [...episodes.children].forEach((button,n) => button.setAttribute('aria-pressed',String(n===i)));
    mainVideo.pause();
    const poster = new Image();
    poster.src = path(file+'.jpg');
    fit(poster.naturalWidth,poster.naturalHeight);
    mainVideo.poster = poster.src;
    attachMovie(file);
    mainVideo.setAttribute('aria-label',current.title + (current.clips.length>1 ? ', выпуск '+(i+1) : ''));

  }
  function showCase(item, queue) {
    current = item;
    playlist = queue;
    text('.pf-kind',item.note || item.group);
    text('#caseTitle',item.title);
    text('#task',item.task);
    text('#solution',item.solution);
    episodes.replaceChildren();
    episodes.hidden = item.clips.length < 2;
    if (!episodes.hidden) item.clips.forEach((clip,i) => {
      const b = document.createElement('button');
      b.textContent = 'Выпуск '+(i+1);
      b.onclick = () => openClip(i);
      episodes.append(b);
    });
    $('.pf-navigation').hidden = playlist.length < 2;
    if (!modal.open) {
      focusReturn = document.activeElement;
      document.documentElement.classList.add('case-active');
      modal.showModal();
    }
    modal.scrollTop = 0;
    $('.pf-info').scrollTop = 0;
    openClip(0);
  }
  function shift(dir) {
    const next = (playlist.indexOf(current) + dir + playlist.length) % playlist.length;
    showCase(playlist[next],playlist);
  }
  $('.prev',modal).onclick = () => shift(-1);
  $('.next',modal).onclick = () => shift(1);
  $('.pf-dismiss').onclick = () => modal.close();
  modal.onclick = event => { if (event.target === modal) modal.close() };
  modal.addEventListener('keydown', event => {
    if (event.target === mainVideo || event.altKey || event.metaKey || event.ctrlKey) return;
    if (playlist.length > 1 && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      shift(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  function linkedCase() {
    const item = items.find(item => '#case-' + cover(item) === location.hash);
    if (item) showCase(item, items);
  }
  addEventListener('hashchange', linkedCase);
  linkedCase();
  modal.addEventListener('close', () => {
    if (location.hash.startsWith('#case-')) history.replaceState(null,'',location.href.split('#')[0]+'#cases');
    mainVideo.pause();
    disconnect();
    mainVideo.removeAttribute('src');
    mainVideo.load();
    document.documentElement.classList.remove('case-active');
    focusReturn?.focus({preventScroll:true});
  });
})();
