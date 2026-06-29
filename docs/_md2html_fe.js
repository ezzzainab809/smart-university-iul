// Minimal Markdown -> styled HTML converter for the database-design doc.
// Handles: headings, GFM tables, bullet lists, bold (**...**), inline code, hr, paragraphs.
const fs = require('fs');

const src = fs.readFileSync('ch6-frontend-implementation.md', 'utf8');
const lines = src.split(/\r?\n/);
const out = [];
let i = 0;

function inline(s) {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

while (i < lines.length) {
  let line = lines[i];

  // fenced code block ```
  if (/^```/.test(line)) {
    i++;
    const code = [];
    while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
    i++; // skip closing ```
    const esc = code.join('\n')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    out.push(`<pre class="code">${esc}</pre>`);
    continue;
  }

  // table: a line with | followed by a |---| separator
  if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
    const header = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    i += 2; // skip header + separator
    const rows = [];
    while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
      rows.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      i++;
    }
    out.push('<table>');
    out.push('<thead><tr>' + header.map(h => `<th>${inline(h)}</th>`).join('') + '</tr></thead>');
    out.push('<tbody>' + rows.map(r => '<tr>' + r.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>');
    out.push('</table>');
    continue;
  }

  // headings
  let m;
  if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
    const lvl = m[1].length;
    out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
    i++; continue;
  }

  // hr
  if (/^---\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

  // bullet list
  if (/^\s*-\s+/.test(line)) {
    out.push('<ul>');
    while (i < lines.length && /^\s*-\s+/.test(lines[i])) {
      out.push('<li>' + inline(lines[i].replace(/^\s*-\s+/, '')) + '</li>');
      i++;
    }
    out.push('</ul>');
    continue;
  }

  // blank
  if (/^\s*$/.test(line)) { i++; continue; }

  // paragraph (gather until blank)
  const para = [line];
  i++;
  while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^\s*[-#|]/.test(lines[i])) {
    para.push(lines[i]); i++;
  }
  out.push('<p>' + inline(para.join(' ')) + '</p>');
}

const html = `<!doctype html><html><head><meta charset="utf-8">
<title>Database Design</title>
<style>
  body{font-family:"Times New Roman",Georgia,serif;font-size:12pt;line-height:1.5;color:#111;max-width:900px;margin:24px auto;padding:0 16px;}
  h1,h2,h3,h4{font-family:"Times New Roman",Georgia,serif;font-weight:bold;}
  h1{font-size:18pt;} h2{font-size:15pt;margin-top:28px;} h3{font-size:13pt;margin-top:22px;}
  table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:9pt;line-height:1.2;}
  th,td{border:1px solid #444;padding:2px 5px;text-align:left;vertical-align:top;}
  th{background:#e9e9e9;font-weight:bold;}
  code{font-family:Consolas,monospace;font-size:8.5pt;background:#f3f3f3;padding:0 2px;}
  pre.code{font-family:Consolas,monospace;font-size:9pt;line-height:1.35;background:#1f2630;color:#e6edf3;padding:10px 12px;border-radius:4px;overflow-x:auto;white-space:pre;margin:8px 0 14px;}
  hr{border:none;border-top:1px solid #ccc;margin:24px 0;}
  ul{margin:8px 0 16px;} li{margin:3px 0;}
  p{margin:8px 0;}
</style></head><body>
${out.join('\n')}
</body></html>`;

fs.writeFileSync('ch6-frontend-implementation.html', html);
console.log('Wrote ch6-frontend-implementation.html');
