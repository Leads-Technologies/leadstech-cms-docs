import OpenAI from 'openai';
import {createReadStream} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';

// Mutating setup requests must not be replayed automatically.
const api = new OpenAI({maxRetries:0,timeout:30_000});
const store = await api.vectorStores.create({name:'training-editor-v3'});
console.log('Store', store.id);
const file = await api.files.create({
  file: createReadStream('editor-guide.md'), purpose: 'assistants',
});
console.log('File', file.id);
await api.vectorStores.files.create(store.id, {
  file_id: file.id,
  attributes: {tenant:'demo', site:'training', audience:'editor', revision:'v3', language:'zh-HK'},
});
let ready = false;
for (let attempt = 0; attempt < 30; attempt++) {
  const list = await api.vectorStores.files.list(store.id);
  const entry = list.data.find(f => f.id === file.id);
  if (entry?.status === 'completed') { ready = true; break; }
  if (entry?.status === 'failed' || entry?.status === 'cancelled') break;
  await wait(2000);
}
if (!ready) throw new Error('索引尚未可用，請檢查原有資源');
