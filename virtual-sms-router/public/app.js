async function api(path, opts={}) {
  const res = await fetch(path, opts);
  return res.json();
}

document.getElementById('genBtn').onclick = async () => {
  const res = await fetch('/api/generate', { method:'POST' });
  const data = await res.json();
  document.getElementById('genResult').innerText = JSON.stringify(data, null,2);
  await refreshMappings();
};

async function refreshMappings(){
  const res = await api('/api/mappings');
  if(!res.success) return;
  const sel = document.getElementById('virtualSelect');
  sel.innerHTML = '';
  res.numbers.forEach(n=>{
    const opt = document.createElement('option');
    opt.value = n.virtual;
    opt.text = `${n.virtual} → ${n.real_number || '[not linked]'}`;
    sel.appendChild(opt);
  });
  document.getElementById('mapOut').innerText = JSON.stringify(res.numbers, null,2);
}

document.getElementById('linkBtn').onclick = async () => {
  const virtual = document.getElementById('virtualSelect').value;
  const real = document.getElementById('realInput').value.trim();
  if(!virtual || !real) return alert('select virtual and enter real');
  const res = await fetch('/api/link', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ virtual, real }) });
  const data = await res.json();
  document.getElementById('linkResult').innerText = JSON.stringify(data, null,2);
  await refreshMappings();
};

document.getElementById('refreshMap').onclick = refreshMappings;

document.getElementById('refreshInbox').onclick = async () => {
  const res = await api('/api/messages');
  if(!res.success) return;
  document.getElementById('inboxOut').innerText = JSON.stringify(res.messages, null,2);
};

document.getElementById('sendBtn').onclick = async () => {
  const to = document.getElementById('sendTo').value;
  const message = document.getElementById('sendText').value;
  const res = await fetch('/api/send', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ to, message }) });
  const data = await res.json();
  document.getElementById('sendResult').innerText = JSON.stringify(data, null,2);
};

// init
refreshMappings();
document.getElementById('refreshInbox').click();