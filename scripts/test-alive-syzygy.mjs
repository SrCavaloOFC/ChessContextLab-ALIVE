import assert from 'node:assert/strict';
import {testProfile} from './test-profile.mjs';
import {spawn, spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const resources = process.env.CCL_ALIVE_RESOURCES || path.join(root, 'src-alive/resources');
const exe = process.env.CCL_ALIVE_APP || path.join(root, 'target/release/chess-context-lab-alive.exe');
const fixture = path.resolve(process.env.CCL_SYZYGY_TABLES || path.join(root, 'reports/syzygy-test-tables'));
const python = process.env.CCL_SYZYGY_PYTHON || 'python';
const manifest=JSON.parse(await fs.readFile(path.join(root,'reports/syzygy-test-manifest.json'),'utf8'));
const digest=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
for(const [file,expected] of Object.entries(manifest))assert.equal(await digest(path.join(fixture,file)),expected.sha256,`Fixture integrity: ${file}`);
const oracle = spawnSync(python, [path.join(root, 'scripts/syzygy-oracle.py'), fixture], {encoding:'utf8', windowsHide:true});
assert.equal(oracle.status, 0, oracle.stderr || String(oracle.error));
const cases = JSON.parse(oracle.stdout);
const profile = await testProfile(root, 'syzygy-profile-');
const tables = path.join(profile, 'Tabelas de finais ação');
await fs.cp(fixture, tables, {recursive:true,dereference:true});
assert.equal((await fs.lstat(tables)).isSymbolicLink(),false,'Fault injection must use independent files, never a junction to the reference tables');
assert.notEqual(await fs.realpath(tables),await fs.realpath(fixture));
const filenames = (await fs.readdir(tables)).filter(file => /\.rtb[wz]$/i.test(file));
const groups = [];
let child, base;

async function open() {
    child = spawn(exe, ['--server-test', '--data-dir', profile, '--resources', resources], {windowsHide:true, stdio:['pipe','pipe','pipe']});
    child.stderr.on('data', b => process.stderr.write(b));
    const port = await new Promise((resolve, reject) => {
        createInterface({input:child.stdout}).once('line', resolve);
        child.once('exit', c => reject(Error('Backend encerrou: '+c)));
    });
    base = `http://127.0.0.1:${port}`;
}
async function close() {
    if (!child) return;
    const process = child;
    child = undefined;
    process.stdin.end('quit\n');
    await new Promise(resolve => {process.once('exit', resolve); setTimeout(() => {process.kill(); resolve()}, 3000).unref()});
}
async function api(route, body) {
    const response = await fetch(`${base}/api/${route}`, body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json','X-Chess-Lab':'1'}, body:JSON.stringify(body)});
    const data = await response.json();
    if (!response.ok) throw Error(data.error);
    return data;
}
function done(label) {groups.push(label); console.log('OK', label);}
const study = fen => api('study', {fen, search:true});
const labels = ['derrota', 'derrota evitável pela regra dos 50 lances', 'empate', 'vitória anulada pela regra dos 50 lances', 'vitória'];
async function exact(testCase) {
    const result = await study(testCase.fen);
    assert.ok(result.lines.length, testCase.fen);
    assert.ok(result.table?.includes(`· ${labels[testCase.wdl + 2]}.`), `${testCase.fen}: ${result.table}`);
    const dtz = Number(result.table.match(/DTZ ([+-]?\d+)\./)?.[1]);
    assert.ok(Number.isFinite(dtz) && Math.abs(dtz - testCase.dtz) <= 1, `${testCase.fen}: DTZ ${dtz} != ${testCase.dtz}`);
    return { ...testCase, actualDtz:dtz, table:result.table };
}

try {
    await open();
    await api('settings', {threads:1,hash:32,skill:20,depth:8,multipv:2,search_ms:100});
    await api('prefs', {syzygy:tables});
    assert.equal((await api('health')).table_count, filenames.length);
    const checked = [];
    for (const testCase of cases) checked.push(await exact(testCase));
    done(`${checked.length} posições independentes com 3 a 7 peças, WDL, DTZ e ambos os lados`);

    const sample = cases.find(c => c.material === 'KQvK' && c.wdl === 2);
    assert.ok((await study(sample.fen)).lines.some(line => line.tbhits > 0), 'Stockfish did not access the tables in the accented path');
    const unicode = path.join(profile, '残局表 ♞');
    await fs.cp(fixture, unicode, {recursive:true});
    await api('prefs',{syzygy:unicode});
    await exact(sample);
    assert.ok((await study(sample.fen)).lines.some(line => line.tbhits > 0), 'Stockfish did not access the Unicode path');
    await api('prefs',{syzygy:tables});
    done('Stockfish confirma acessos Syzygy reais (tbhits) com espaços, acentos e caracteres Unicode');
    const halfmove = sample.fen.replace(/ 0 1$/, ' 97 1');
    assert.match((await study(halfmove)).table, /97 meios-lances.*50 lances/);
    assert.match((await study('4k3/8/8/8/8/8/8/4K2R w K - 0 1')).table, /direitos de roque/);
    assert.equal((await study('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).table, null);
    assert.match((await study('7k/8/8/8/8/8/1N6/K2R4 w - - 0 1')).table, /sem cobertura/);
    done('Regra dos 50 lances, roque, limite de peças e material sem tabela');

    const wdlOnly = path.join(profile,'wdl-only');
    await fs.mkdir(wdlOnly);
    await fs.copyFile(path.join(tables,'KQvK.rtbw'),path.join(wdlOnly,'KQvK.rtbw'));
    await api('prefs',{syzygy:wdlOnly});
    assert.equal((await api('health')).table_count,1);
    const partial = await study(sample.fen);
    assert.match(partial.table,/vitória\./);
    assert.ok(!partial.table.includes('DTZ'));
    const dtzOnly = path.join(profile,'dtz-only');
    await fs.mkdir(dtzOnly);
    await fs.copyFile(path.join(tables,'KQvK.rtbz'),path.join(dtzOnly,'KQvK.rtbz'));
    await api('prefs',{syzygy:dtzOnly});
    assert.match((await study(sample.fen)).table,/sem cobertura/);
    const uppercase = path.join(profile,'uppercase');
    await fs.mkdir(uppercase);
    await fs.copyFile(path.join(tables,'KQvK.rtbw'),path.join(uppercase,'KQvK.RTBW'));
    await fs.copyFile(path.join(tables,'KQvK.rtbz'),path.join(uppercase,'KQvK.RTBZ'));
    await api('prefs',{syzygy:uppercase});
    assert.equal((await api('health')).table_count,2);
    await exact(sample);
    done('Pasta somente WDL, pasta somente DTZ e extensões maiúsculas');

    await api('prefs',{syzygy:tables});
    const invalid = path.join(profile,'invalid');
    await fs.mkdir(invalid);
    await assert.rejects(api('prefs',{syzygy:invalid}),/Nenhuma tabela/);
    await assert.rejects(api('prefs',{syzygy:path.join(profile,'missing')}),/não encontrada/);
    await assert.rejects(api('prefs',{syzygy:'relative'}),/não encontrada/);
    await assert.rejects(api('prefs',{syzygy:`${invalid};${tables}`}),/pasta local válida/);
    const malformed = path.join(invalid,'KQvK.rtbw');
    await fs.writeFile(malformed,Buffer.alloc(13));
    await assert.rejects(api('prefs',{syzygy:invalid}),/Tabela Syzygy inválida/);
    await fs.writeFile(malformed,Buffer.alloc(80));
    await assert.rejects(api('prefs',{syzygy:invalid}),/cabeçalho incorreto/);
    assert.equal((await api('health')).table_count,filenames.length);
    const damaged = path.join(tables,'KQvK.rtbw');
    await fs.writeFile(damaged,Buffer.alloc(80));
    assert.equal((await api('health')).table_count,0);
    const fallback = await study(sample.fen);
    assert.match(fallback.table,/sem cobertura/);
    assert.ok(fallback.lines.length);
    assert.equal(fallback.lines.reduce((sum, line) => sum + line.tbhits, 0), 0);
    await fs.copyFile(path.join(fixture,'KQvK.rtbw'),damaged);
    await exact(sample);
    done('Pasta vazia, ausente, relativa, arquivo truncado, cabeçalho inválido e recuperação sem travar o motor');

    await close(); await open();
    assert.equal((await api('health')).table_count,filenames.length);
    await exact(sample);
    const renamed = path.join(profile,'removed-tables');
    await fs.rename(tables,renamed);
    assert.equal((await api('health')).table_count,0);
    assert.match((await study(sample.fen)).table,/sem cobertura/);
    await fs.rename(renamed,tables);
    await exact(sample);
    await api('prefs',{syzygy:''});
    assert.equal((await api('health')).table_count,0);
    assert.equal((await study(sample.fen)).table,null);
    done('Persistência após reinício, desaparecimento da pasta, retorno e desativação');
    for(const [file,expected] of Object.entries(manifest))assert.equal(await digest(path.join(fixture,file)),expected.sha256,`Reference changed during fault injection: ${file}`);
    await fs.writeFile(path.join(root,'reports','alive-syzygy.json'),JSON.stringify({status:'passed',files:filenames.length,groups,positions:checked,referencePreserved:true,independentFaultInjection:true},null,2));
} finally {await close();}
