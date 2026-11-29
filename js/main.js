// Dashboard des ventes de jeux vidéo (D3.js)
// Les ventes sont en millions d'exemplaires.

(function () {
  'use strict';

  // On essaie d'abord le fichier local, puis l'adresse d'origine
  const SOURCES = [
    'data/video-game-sales-data.json',
    'https://cdn.freecodecamp.org/testable-projects-fcc/data/tree_map/video-game-sales-data.json'
  ];

  // Seules les 7 meilleures plateformes ont leur propre couleur, les autres sont en gris
  const NB_COULEURS = 7;

  const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const pourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });

  const state = {
    games: [],      // tous les jeux : { name, platform, value }
    platforms: [],  // plateformes triées par ventes : { name, total, count }
    rank: new Map(),// rang de chaque plateforme (sert à choisir sa couleur)
    selected: null, // plateforme choisie
    query: ''       // texte recherché
  };

  let palette = {};

  const $ = (id) => document.getElementById(id);
  const tooltip = $('tooltip');

  // ---------- Chargement des données ----------

  async function loadData() {
    for (const url of SOURCES) {
      try {
        const res = await fetch(url);
        if (res.ok) return await res.json();
      } catch (e) {
        // on passe à la source suivante
      }
    }
    throw new Error('Impossible de charger les données.');
  }

  // Le JSON est organisé en plateformes qui contiennent des jeux
  function parse(raw) {
    const games = [];
    (raw.children || []).forEach((platform) => {
      (platform.children || []).forEach((g) => {
        const value = +g.value;
        if (Number.isFinite(value)) {
          games.push({ name: g.name, platform: platform.name, value: value });
        }
      });
    });
    return games;
  }

  // ---------- Couleurs ----------

  function readPalette() {
    const css = getComputedStyle(document.documentElement);
    const get = (name) => css.getPropertyValue(name).trim();
    const series = [];
    for (let i = 1; i <= NB_COULEURS; i++) series.push(get('--s' + i));
    return { series: series, other: get('--other'), grid: get('--grid') };
  }

  function colorOf(platform) {
    const r = state.rank.get(platform);
    return r !== undefined && r < NB_COULEURS ? palette.series[r] : palette.other;
  }

  // Texte noir ou blanc selon la clarté du fond
  function textOn(fill) {
    return d3.lab(fill).l > 62 ? '#111111' : '#ffffff';
  }

  // ---------- Petits outils ----------

  function setSelected(name) {
    state.selected = state.selected === name ? null : name;
    $('platform-select').value = state.selected || '';
    render();
  }

  function showTip(event, title, lines) {
    tooltip.replaceChildren();
    const t = document.createElement('strong');
    t.textContent = title;
    tooltip.appendChild(t);
    lines.forEach((line) => {
      const s = document.createElement('span');
      s.textContent = line;
      tooltip.appendChild(s);
    });
    tooltip.hidden = false;
    moveTip(event);
  }

  function moveTip(event) {
    const pad = 14;
    const w = tooltip.offsetWidth;
    const h = tooltip.offsetHeight;
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + w > window.innerWidth - 8) x = event.clientX - w - pad;
    if (y + h > window.innerHeight - 8) y = event.clientY - h - pad;
    tooltip.style.left = Math.max(8, x) + 'px';
    tooltip.style.top = Math.max(8, y) + 'px';
  }

  function hideTip() {
    tooltip.hidden = true;
  }

  // Branche l'infobulle sur une sélection D3
  function withTip(selection, content) {
    selection
      .on('pointerenter', (event, d) => {
        const c = content(d);
        showTip(event, c.title, c.lines);
      })
      .on('pointermove', moveTip)
      .on('pointerleave', hideTip);
  }

  function messageVide(svg, width, height, text) {
    svg.attr('viewBox', `0 0 ${width} ${height}`);
    svg.append('text')
      .attr('class', 'muted')
      .attr('x', width / 2)
      .attr('y', height / 2)
      .attr('text-anchor', 'middle')
      .text(text);
  }

  // Rectangle dont seul le bout droit est arrondi (pour les barres)
  function barPath(x, y, w, h) {
    const r = Math.min(4, w, h / 2);
    return `M${x},${y} h${w - r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - r)} z`;
  }

  // ---------- Indicateurs ----------

  function renderKpis(games) {
    const total = d3.sum(games, (d) => d.value);
    const best = d3.greatest(games, (d) => d.value);
    $('kpi-games').textContent = games.length;
    $('kpi-platforms').textContent = new Set(games.map((g) => g.platform)).size;
    $('kpi-total').textContent = games.length ? nombre.format(total) + ' M' : '–';
    $('kpi-best').textContent = best ? best.name : '–';
    $('kpi-best-detail').textContent = best ? nombre.format(best.value) + ' M · ' + best.platform : '';
  }

  // ---------- Barres : ventes par plateforme ----------

  function renderBars(games) {
    const svg = d3.select('#bar');
    svg.selectAll('*').remove();

    const data = d3.rollups(games, (v) => d3.sum(v, (d) => d.value), (d) => d.platform)
      .map(([name, total]) => ({ name: name, total: total }))
      .sort((a, b) => b.total - a.total);

    if (!data.length) {
      messageVide(svg, 520, 120, 'Aucun résultat');
      return;
    }

    const margin = { top: 8, right: 52, bottom: 26, left: 52 };
    const rowH = 31;
    const W = 520;
    const H = margin.top + margin.bottom + data.length * rowH;
    svg.attr('viewBox', `0 0 ${W} ${H}`);

    const x = d3.scaleLinear()
      .domain([0, d3.max(data, (d) => d.total)])
      .nice()
      .range([margin.left, W - margin.right]);

    const y = d3.scaleBand()
      .domain(data.map((d) => d.name))
      .range([margin.top, H - margin.bottom])
      .padding(0.22);

    // quadrillage et axe du bas
    const ticks = x.ticks(5);
    svg.append('g').selectAll('line')
      .data(ticks)
      .join('line')
      .attr('class', 'grid-line')
      .attr('x1', (d) => x(d)).attr('x2', (d) => x(d))
      .attr('y1', margin.top).attr('y2', H - margin.bottom);

    svg.append('g').selectAll('text')
      .data(ticks)
      .join('text')
      .attr('class', 'muted')
      .attr('font-size', 11)
      .attr('text-anchor', 'middle')
      .attr('x', (d) => x(d))
      .attr('y', H - 8)
      .text((d) => nombre.format(d));

    const rows = svg.append('g').selectAll('g')
      .data(data)
      .join('g')
      .attr('class', 'clickable')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', (d) => `${d.name} : ${nombre.format(d.total)} millions d'exemplaires`)
      .attr('opacity', (d) => (state.selected && state.selected !== d.name ? 0.35 : 1))
      .on('click', (event, d) => setSelected(d.name))
      .on('keydown', (event, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelected(d.name);
        }
      });

    // zone cliquable sur toute la largeur de la ligne
    rows.append('rect')
      .attr('x', 0).attr('width', W)
      .attr('y', (d) => y(d.name) - (y.step() - y.bandwidth()) / 2)
      .attr('height', y.step())
      .attr('fill', 'transparent');

    rows.append('path')
      .attr('d', (d) => barPath(margin.left, y(d.name), Math.max(2, x(d.total) - margin.left), y.bandwidth()))
      .attr('fill', (d) => colorOf(d.name));

    rows.append('text')
      .attr('font-size', 13)
      .attr('text-anchor', 'end')
      .attr('x', margin.left - 8)
      .attr('y', (d) => y(d.name) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .text((d) => d.name);

    rows.append('text')
      .attr('class', 'muted')
      .attr('font-size', 12)
      .attr('x', (d) => x(d.total) + 6)
      .attr('y', (d) => y(d.name) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .text((d) => nombre.format(d.total));

    withTip(rows, (d) => ({
      title: d.name,
      lines: [
        nombre.format(d.total) + ' millions d\'exemplaires',
        pourcent.format(d.total / d3.sum(data, (e) => e.total)) + ' des ventes affichées'
      ]
    }));
  }

  // ---------- Anneau : répartition ----------

  function renderDonut(games) {
    const svg = d3.select('#donut');
    const legend = d3.select('#legend');
    svg.selectAll('*').remove();
    legend.selectAll('*').remove();

    const byPlatform = d3.rollups(games, (v) => d3.sum(v, (d) => d.value), (d) => d.platform)
      .map(([name, total]) => ({ name: name, total: total }));

    if (!byPlatform.length) {
      messageVide(svg, 300, 120, 'Aucun résultat');
      return;
    }

    // les plateformes sans couleur propre sont regroupées dans "Autres"
    const named = byPlatform.filter((d) => state.rank.get(d.name) < NB_COULEURS);
    const others = byPlatform.filter((d) => state.rank.get(d.name) >= NB_COULEURS);
    const slices = named.map((d) => ({ name: d.name, total: d.total, color: colorOf(d.name), selectable: true }));
    if (others.length) {
      slices.push({
        name: 'Autres plateformes',
        total: d3.sum(others, (d) => d.total),
        color: palette.other,
        selectable: false,
        detail: others.length + ' plateformes'
      });
    }
    slices.sort((a, b) => (a.selectable === b.selectable ? b.total - a.total : a.selectable ? -1 : 1));

    const total = d3.sum(slices, (d) => d.total);
    const size = 280;
    svg.attr('viewBox', `0 0 ${size} ${size}`);

    const arc = d3.arc().innerRadius(78).outerRadius(128);
    const arcs = d3.pie().sort(null).value((d) => d.total).padAngle(0)(slices);

    const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);

    const paths = g.selectAll('path')
      .data(arcs)
      .join('path')
      .attr('d', arc)
      .attr('fill', (d) => d.data.color)
      .attr('stroke', getComputedStyle(document.documentElement).getPropertyValue('--surface').trim())
      .attr('stroke-width', 2)
      .attr('opacity', (d) => (state.selected && state.selected !== d.data.name ? 0.35 : 1))
      .attr('class', (d) => (d.data.selectable ? 'clickable' : null))
      .on('click', (event, d) => { if (d.data.selectable) setSelected(d.data.name); });

    withTip(paths, (d) => ({
      title: d.data.name,
      lines: [
        nombre.format(d.data.total) + ' millions d\'exemplaires',
        pourcent.format(d.data.total / total) + (d.data.detail ? ' · ' + d.data.detail : '')
      ]
    }));

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('font-size', 26)
      .attr('font-weight', 700)
      .attr('y', 4)
      .text(nombre.format(total));
    g.append('text')
      .attr('class', 'muted')
      .attr('text-anchor', 'middle')
      .attr('font-size', 12)
      .attr('y', 24)
      .text('millions d\'exemplaires');

    // légende (aussi utilisable au clavier)
    slices.forEach((s) => {
      const li = legend.append('li');
      const btn = li.append('button')
        .attr('type', 'button')
        .attr('disabled', s.selectable ? null : true)
        .on('click', () => setSelected(s.name));
      btn.append('span').attr('class', 'swatch').style('background', s.color);
      btn.append('span').text(s.name);
      btn.append('span').attr('class', 'pct').text(pourcent.format(s.total / total));
    });
  }

  // ---------- Treemap : un rectangle par jeu ----------

  function renderTreemap(games) {
    const svg = d3.select('#treemap');
    svg.selectAll('*').remove();

    // la taille suit la largeur de la carte, pour rester lisible sur téléphone
    const card = svg.node().parentNode;
    const W = Math.max(300, Math.round(card.clientWidth - 32));
    const H = W < 600 ? 560 : 460;

    if (!games.length) {
      messageVide(svg, W, 120, 'Aucun résultat');
      return;
    }
    svg.attr('viewBox', `0 0 ${W} ${H}`);

    const tree = {
      name: 'racine',
      children: d3.groups(games, (g) => g.platform).map(([name, list]) => ({ name: name, children: list }))
    };

    const root = d3.hierarchy(tree)
      .sum((d) => d.value || 0)
      .sort((a, b) => b.value - a.value);

    d3.treemap()
      .size([W, H])
      .paddingInner((d) => (d.depth === 0 ? 5 : 2))
      .paddingTop((d) => (d.depth === 1 ? 15 : 0))
      .round(true)(root);

    const total = root.value;

    // nom de la plateforme au-dessus de chaque groupe
    svg.append('g').selectAll('text')
      .data(root.children.filter((d) => d.x1 - d.x0 > 34))
      .join('text')
      .attr('class', 'muted')
      .attr('font-size', 11)
      .attr('font-weight', 600)
      .attr('x', (d) => d.x0)
      .attr('y', (d) => d.y0 + 11)
      .text((d) => {
        const maxChars = Math.floor((d.x1 - d.x0) / 6.5);
        return d.data.name.length > maxChars ? d.data.name.slice(0, Math.max(maxChars - 1, 1)) + '…' : d.data.name;
      });

    const leaves = svg.append('g').selectAll('g')
      .data(root.leaves())
      .join('g')
      .attr('class', 'clickable')
      .on('click', (event, d) => setSelected(d.data.platform));

    leaves.append('rect')
      .attr('x', (d) => d.x0)
      .attr('y', (d) => d.y0)
      .attr('width', (d) => d.x1 - d.x0)
      .attr('height', (d) => d.y1 - d.y0)
      .attr('rx', 3)
      .attr('fill', (d) => colorOf(d.data.platform));

    // le nom du jeu n'est écrit que si le rectangle est assez grand
    leaves.each(function (d) {
      const w = d.x1 - d.x0;
      const h = d.y1 - d.y0;
      if (w < 56 || h < 30) return;
      const fill = textOn(colorOf(d.data.platform));
      const maxChars = Math.floor((w - 10) / 6.4);
      const name = d.data.name.length > maxChars ? d.data.name.slice(0, Math.max(maxChars - 1, 1)) + '…' : d.data.name;
      const node = d3.select(this);
      node.append('text')
        .attr('x', d.x0 + 6).attr('y', d.y0 + 15)
        .attr('font-size', 11).attr('font-weight', 600)
        .style('fill', fill)
        .style('pointer-events', 'none')
        .text(name);
      if (h >= 44) {
        node.append('text')
          .attr('x', d.x0 + 6).attr('y', d.y0 + 29)
          .attr('font-size', 10.5)
          .style('fill', fill)
          .style('pointer-events', 'none')
          .text(nombre.format(d.data.value) + ' M');
      }
    });

    withTip(leaves, (d) => ({
      title: d.data.name,
      lines: [
        d.data.platform,
        nombre.format(d.data.value) + ' millions d\'exemplaires',
        pourcent.format(d.data.value / total) + ' de la sélection'
      ]
    }));
  }

  // ---------- Tableau : classement ----------

  function renderTable(games) {
    const body = d3.select('#table-body');
    body.selectAll('*').remove();

    const top = games.slice().sort((a, b) => b.value - a.value).slice(0, 10);

    if (!top.length) {
      body.append('tr').append('td')
        .attr('colspan', 4)
        .text('Aucun jeu ne correspond à ces filtres.');
      return;
    }

    top.forEach((g, i) => {
      const tr = body.append('tr');
      tr.append('td').text(i + 1);
      tr.append('td').text(g.name);
      const cell = tr.append('td');
      cell.append('span').attr('class', 'swatch').style('background', colorOf(g.platform));
      cell.append('span').text(g.platform);
      tr.append('td').attr('class', 'num').text(nombre.format(g.value));
    });
  }

  // ---------- Ligne d'état ----------

  function renderStatus(games) {
    const parts = [];
    if (state.selected) parts.push('Plateforme : ' + state.selected);
    if (state.query) parts.push('Recherche : « ' + state.query + ' »');
    parts.push(games.length + (games.length > 1 ? ' jeux' : ' jeu'));
    $('status').textContent = parts.join(' · ');
  }

  // ---------- Affichage général ----------

  function render() {
    palette = readPalette();
    const q = state.query.trim().toLowerCase();

    // les graphiques de comparaison gardent toutes les plateformes (filtre de recherche seulement)
    const bySearch = state.games.filter((g) => !q || g.name.toLowerCase().includes(q));
    // le reste suit aussi la plateforme choisie
    const scoped = bySearch.filter((g) => !state.selected || g.platform === state.selected);

    renderKpis(scoped);
    renderBars(bySearch);
    renderDonut(bySearch);
    renderTreemap(scoped);
    renderTable(scoped);
    renderStatus(scoped);
  }

  // ---------- Démarrage ----------

  function setupControls() {
    const select = $('platform-select');
    select.replaceChildren();
    const all = document.createElement('option');
    all.value = '';
    all.textContent = 'Toutes les plateformes';
    select.appendChild(all);
    state.platforms.forEach((p) => {
      const o = document.createElement('option');
      o.value = p.name;
      o.textContent = `${p.name} (${p.count})`;
      select.appendChild(o);
    });

    select.addEventListener('change', () => {
      state.selected = select.value || null;
      render();
    });

    $('search').addEventListener('input', (e) => {
      state.query = e.target.value;
      render();
    });

    $('reset').addEventListener('click', () => {
      state.selected = null;
      state.query = '';
      select.value = '';
      $('search').value = '';
      render();
    });

    // on redessine quand la largeur de la fenêtre change (le treemap s'adapte)
    let largeur = window.innerWidth;
    let attente;
    window.addEventListener('resize', () => {
      clearTimeout(attente);
      attente = setTimeout(() => {
        if (window.innerWidth !== largeur) {
          largeur = window.innerWidth;
          render();
        }
      }, 150);
    });

    // si le thème clair/sombre change, on redessine avec les bonnes couleurs
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
  }

  async function init() {
    try {
      const raw = await loadData();
      state.games = parse(raw);
      if (!state.games.length) throw new Error('Le fichier de données est vide.');

      state.platforms = d3.rollups(
        state.games,
        (v) => ({ total: d3.sum(v, (d) => d.value), count: v.length }),
        (d) => d.platform
      )
        .map(([name, s]) => ({ name: name, total: s.total, count: s.count }))
        .sort((a, b) => b.total - a.total);

      state.platforms.forEach((p, i) => state.rank.set(p.name, i));

      setupControls();
      render();
    } catch (err) {
      const box = $('error');
      box.hidden = false;
      box.textContent = err.message + ' Vérifiez votre connexion internet ou ajoutez le fichier data/video-game-sales-data.json.';
    }
  }

  window.addEventListener('DOMContentLoaded', init);
})();
