const fileInput = document.getElementById('fileInput');
const downFilter = document.getElementById('downFilter');
const distanceFilter = document.getElementById('distanceFilter');
const fieldFilter = document.getElementById('fieldFilter');
const analyzeBtn = document.getElementById('analyzeBtn');
const statusBox = document.getElementById('status');
const summary = document.getElementById('summary');
const resultTable = document.getElementById('resultTable');
const resultBody = resultTable.querySelector('tbody');

let plays = [];

fileInput.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const text = await file.text();
  plays = parseHudlCsv(text);

  if (!plays.length) {
    statusBox.textContent = 'No valid rows found. Check column names and values.';
    return;
  }

  statusBox.textContent = `Loaded ${plays.length} plays from ${file.name}.`;
});

analyzeBtn.addEventListener('click', () => {
  if (!plays.length) {
    statusBox.textContent = 'Upload a CSV file first.';
    return;
  }

  const filtered = plays.filter((play) => {
    if (downFilter.value && String(play.down) !== downFilter.value) return false;
    if (distanceFilter.value && bucketDistance(play.distance) !== distanceFilter.value) return false;
    if (fieldFilter.value && bucketFieldPosition(play.yardLine) !== fieldFilter.value) return false;
    return true;
  });

  renderResults(filtered);
});

function renderResults(rows) {
  resultBody.innerHTML = '';

  if (!rows.length) {
    summary.innerHTML = '<p>No plays matched these filters.</p>';
    resultTable.hidden = true;
    return;
  }

  const grouped = groupByPlayType(rows);
  const total = rows.length;
  const entries = Object.entries(grouped)
    .map(([playType, values]) => {
      const avgYards = values.reduce((acc, n) => acc + n, 0) / values.length;
      return {
        playType,
        count: values.length,
        tendency: (values.length / total) * 100,
        avgYards
      };
    })
    .sort((a, b) => b.count - a.count);

  const top = entries[0];
  summary.innerHTML = `
    <ul class="summary-list">
      <li><strong>Matched plays:</strong> ${total}</li>
      <li><strong>Top tendency:</strong> ${top.playType} (${top.tendency.toFixed(1)}%)</li>
      <li><strong>Explosive check:</strong> ${rows.filter((r) => r.yardsGained >= 12).length} plays gained 12+ yards</li>
    </ul>
  `;

  for (const row of entries) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${row.playType}</td>
      <td>${row.count}</td>
      <td>${row.tendency.toFixed(1)}%</td>
      <td>${row.avgYards.toFixed(2)}</td>
    `;
    resultBody.appendChild(tr);
  }

  resultTable.hidden = false;
}

function parseHudlCsv(csvText) {
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => normalize(h));
  const headerIndex = {
    down: findHeader(headers, ['down']),
    distance: findHeader(headers, ['distance', 'to go', 'yards to go']),
    yardLine: findHeader(headers, ['yard line', 'yardline', 'field position', 'ball on']),
    playType: findHeader(headers, ['play type', 'run pass', 'play']),
    yardsGained: findHeader(headers, ['yards gained', 'gain/loss', 'gain', 'yards'])
  };

  if (Object.values(headerIndex).some((idx) => idx === -1)) return [];

  return lines.slice(1).map((line) => splitCsvLine(line)).map((cols) => {
    const yardLineNumber = toYardLine(cols[headerIndex.yardLine]);
    return {
      down: Number(cols[headerIndex.down]),
      distance: Number(cols[headerIndex.distance]),
      yardLine: yardLineNumber,
      playType: String(cols[headerIndex.playType] || 'Unknown').trim() || 'Unknown',
      yardsGained: Number(cols[headerIndex.yardsGained]) || 0
    };
  }).filter((row) => Number.isFinite(row.down)
    && Number.isFinite(row.distance)
    && Number.isFinite(row.yardLine));
}

function splitCsvLine(line) {
  const out = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  out.push(current.trim());
  return out;
}

function normalize(value) {
  return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function findHeader(headers, aliases) {
  return headers.findIndex((h) => aliases.some((alias) => h.includes(alias)));
}

function toYardLine(raw) {
  const value = String(raw || '').trim().toUpperCase();
  if (!value) return Number.NaN;

  if (/^\d+$/.test(value)) {
    return Number(value);
  }

  const match = value.match(/(OWN|OPP|O|A|H)?\s*(\d{1,2})/);
  if (!match) return Number.NaN;

  const side = match[1];
  const number = Number(match[2]);

  if (['OPP', 'A'].includes(side)) {
    return 100 - number;
  }

  if (['OWN', 'O', 'H'].includes(side)) {
    return number;
  }

  return number;
}

function bucketDistance(distance) {
  if (distance <= 3) return 'short';
  if (distance <= 7) return 'medium';
  return 'long';
}

function bucketFieldPosition(yardLine) {
  if (yardLine <= 20) return 'coming-out';
  if (yardLine >= 80 && yardLine <= 89) return 'high-red-zone';
  if (yardLine >= 90) return 'low-red-zone';
  return 'between-20s';
}

function groupByPlayType(rows) {
  return rows.reduce((acc, row) => {
    if (!acc[row.playType]) acc[row.playType] = [];
    acc[row.playType].push(row.yardsGained);
    return acc;
  }, {});
}
